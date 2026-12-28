import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { useBringIntoView } from '../hooks/useBringIntoView';
import type { GeneratedOutfit, useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import { type FeedbackType, useOutfitFeedback } from '../hooks/useOutfitFeedback';
import { apiPost } from '../utils/api';
import { findOutfitItems } from '../utils/findOutfitItems';
import FeedbackHistory from './FeedbackHistory';
import FeedbackModal from './FeedbackModal';
import GeneratedOutfitList, { type ActionFailure, type PendingAction } from './GeneratedOutfitList';

interface GeneratedOutfitsProps {
  generated: ReturnType<typeof useGeneratedOutfits>;
  items: WardrobeItem[];
  /** Goes up with each new set, which is then brought into view, because the form fills the screen. */
  setsMade: number;
  onSaved: () => void;
  apiUrl: string;
  /** Shown under the outfits, also once the user has disliked them all. */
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

/** The latest outfits, to save or rate, and what the user said about earlier ones. */
const GeneratedOutfits: React.FC<GeneratedOutfitsProps> = ({ generated, items, setsMade, onSaved, apiUrl, children }) => {
  const { outfits, prompt, updateOutfits } = generated;
  const feedback = useOutfitFeedback();
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [failure, setFailure] = useState<ActionFailure | null>(null);
  /** The outfit that the user is saying more about. */
  const [explaining, setExplaining] = useState<{ index: number; type: FeedbackType } | null>(null);
  const section = useBringIntoView(setsMade);

  const takeOffList = (index: number) => updateOutfits(current => current.filter((_, i) => i !== index));

  const mark = (index: number, change: Partial<GeneratedOutfit>) =>
    updateOutfits(current => current.map((outfit, i) => (i === index ? { ...outfit, ...change } : outfit)));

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

  const handleExplain = async (text: string) => {
    if (!explaining) return;
    const { index } = explaining;
    const { likeId } = outfits[index];
    const reason = text.trim() || undefined;
    if (explaining.type === 'dislike') {
      await rate(index, 'dislike', reason);
      takeOffList(index);
    } else if (likeId && reason) {
      await feedback.explain(likeId, reason);
    }
    setExplaining(null);
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    await feedback.remove(id);
    mark(outfits.findIndex(({ likeId }) => likeId === id), { likeId: undefined });
  };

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
            explainedLikes={feedback.history.filter(entry => entry.feedback).map(({ id }) => id)}
            onLike={handleLike}
            onExplain={(index, type) => setExplaining({ index, type })}
            onSave={handleSave}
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
        outfitItems={explaining ? outfits[explaining.index]?.items ?? [] : []}
      />

      <FeedbackHistory history={feedback.history} items={items} onDelete={handleDeleteFeedback} />
    </>
  );
};

export default GeneratedOutfits;
