import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { useBringIntoView } from '../hooks/useBringIntoView';
import type { GeneratedOutfit, useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { type FeedbackType, useOutfitFeedback } from '../hooks/useOutfitFeedback';
import { apiPost } from '../utils/api';
import { answerComfort } from '../utils/answerComfort';
import { findOutfitItems } from '../utils/findOutfitItems';
import { findOutfitPieces } from '../utils/outfitPieces';
import { isWorn } from '../utils/questionFit';
import { changeItem } from '../utils/saveItem';
import FeedbackHistory from './FeedbackHistory';
import FeedbackModal from './FeedbackModal';
import GeneratedOutfitList, { type ActionFailure, type PendingAction } from './GeneratedOutfitList';
import type { UncomfortableAnswer } from './UncomfortablePiece';

interface GeneratedOutfitsProps {
  generated: ReturnType<typeof useGeneratedOutfits>;
  items: WardrobeItem[];
  /** Goes up with each new set, which is then brought into view, because the form fills the screen. */
  setsMade: number;
  onSaved: () => void;
  onItemUpdated: (item: WardrobeItem) => void;
  apiUrl: string;
  /** Shown under the outfits. */
  children?: React.ReactNode;
}

async function saveOutfit(outfit: GeneratedOutfit, items: WardrobeItem[], prompt?: string): Promise<void> {
  const { justification, stylingSuggestions } = outfit;
  const response = await apiPost('/api/outfits/save', {
    ...findOutfitItems(outfit.items, items),
    prompt,
    justification,
    stylingSuggestions,
  });
  if (!response.ok) {
    const { error } = await response.json();
    throw new Error(error || 'Failed to save outfit');
  }
}

/** Saves what the user said about the uncomfortable piece, if they picked one, and passes on the changed item. */
async function saveComfort(items: WardrobeItem[], answer: UncomfortableAnswer, onItemUpdated: (item: WardrobeItem) => void) {
  const item = items.find(({ id }) => id === answer.itemId);
  if (!item || !answer.comfort) return;
  const change = answerComfort(answer.comfort) as Partial<WardrobeItem>;
  await changeItem(item.id, change);
  onItemUpdated({ ...item, ...change });
}

const findWornPieces = (itemTitles: string[], items: WardrobeItem[]): WardrobeItem[] =>
  findOutfitPieces({ itemIds: [], itemTitles }, items).flatMap(({ item }) => item ?? []).filter(isWorn);

const withoutFeedback = (outfit: GeneratedOutfit, id: string): GeneratedOutfit => ({
  ...outfit,
  likeId: outfit.likeId === id ? undefined : outfit.likeId,
  dislikeId: outfit.dislikeId === id ? undefined : outfit.dislikeId,
});

/** Runs what a button on an outfit does, and keeps why it failed for that outfit to show. */
function useOutfitAction(outfits: GeneratedOutfit[]) {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);

  const run = async (action: PendingAction, work: () => Promise<void>) => {
    setPending(action);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
      setFailure({ outfit: outfits[action.index], message });
    } finally {
      setPending(null);
    }
  };

  return { pending, failure, run };
}

/** The latest outfits, to save or rate, and what the user said about earlier ones. */
const GeneratedOutfits: React.FC<GeneratedOutfitsProps> = props => {
  const { generated, items, setsMade, onSaved, onItemUpdated, apiUrl, children } = props;
  const { outfits, prompt, updateOutfits } = generated;
  const feedback = useOutfitFeedback();
  const { pending, failure, run } = useOutfitAction(outfits);
  /** The outfit that the user is saying more about. */
  const [explaining, setExplaining] = useState<{ index: number; type: FeedbackType } | null>(null);
  const [newDislikeId, setNewDislikeId] = useState<string>();
  const section = useBringIntoView(setsMade);

  const mark = (index: number, change: Partial<GeneratedOutfit>) =>
    updateOutfits(current => current.map((outfit, i) => (i === index ? { ...outfit, ...change } : outfit)));

  const handleSave = (index: number) =>
    run({ index, name: 'save' }, async () => {
      await saveOutfit(outfits[index], items, prompt);
      mark(index, { saved: true });
      onSaved();
    });

  const rate = (index: number, type: FeedbackType, reason?: string) =>
    feedback.send({ ...findOutfitItems(outfits[index].items, items), type, feedback: reason, prompt });

  const handleLike = (index: number) =>
    run({ index, name: 'like' }, async () => mark(index, { likeId: await rate(index, 'like') }));

  const removeFeedback = async (id: string) => {
    await feedback.remove(id);
    updateOutfits(current => current.map(outfit => withoutFeedback(outfit, id)));
  };

  const handleUndoDislike = (index: number, dislikeId: string) =>
    run({ index, name: 'undo' }, () => removeFeedback(dislikeId));

  const handleExplain = async (text: string, uncomfortable?: UncomfortableAnswer) => {
    if (!explaining) return;
    const { index } = explaining;
    const { likeId } = outfits[index];
    const reason = text.trim() || undefined;
    if (uncomfortable) await saveComfort(items, uncomfortable, onItemUpdated);
    if (explaining.type === 'dislike') {
      const dislikeId = await rate(index, 'dislike', reason);
      mark(index, { dislikeId });
      setNewDislikeId(dislikeId);
    } else if (likeId && reason) {
      await feedback.explain(likeId, reason);
    }
    setExplaining(null);
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    await removeFeedback(id);
  };

  const explainedTitles = explaining ? outfits[explaining.index]?.items ?? [] : [];

  return (
    <>
      {outfits.length > 0 && (
        <div className="generated-outfits-section" ref={section} tabIndex={-1}>
          <GeneratedOutfitList
            outfits={outfits}
            prompt={prompt}
            items={items}
            pending={pending}
            failure={failure}
            explainedFeedback={feedback.history.filter(entry => entry.feedback).map(({ id }) => id)}
            onLike={handleLike}
            onExplain={(index, type) => setExplaining({ index, type })}
            onSave={handleSave}
            onUndoDislike={handleUndoDislike}
            newDislikeId={newDislikeId}
            apiUrl={apiUrl}
          />
        </div>
      )}
      {children}

      <FeedbackModal
        isOpen={explaining !== null}
        onClose={() => setExplaining(null)}
        onSubmit={handleExplain}
        type={explaining?.type ?? 'like'}
        outfitItems={explainedTitles}
        wornPieces={findWornPieces(explainedTitles, items)}
        apiUrl={apiUrl}
      />

      <FeedbackHistory history={feedback.history} items={items} onDelete={handleDeleteFeedback} />
    </>
  );
};

export default GeneratedOutfits;
