import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { useBringIntoView } from '../hooks/useBringIntoView';
import type { useGeneratedOutfits } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import { useOutfitKeeping } from '../hooks/useOutfitKeeping';
import { useOutfitPictures } from '../hooks/useOutfitPictures';
import { useOutfitRatings } from '../hooks/useOutfitRatings';
import { answerComfort } from '../utils/answerComfort';
import { findOutfitPieces, ownedItems } from '../utils/outfitPieces';
import { isWorn } from '../utils/questionFit';
import { changeItem } from '../utils/saveItem';
import ChangeOutfitDialog from './ChangeOutfitDialog';
import FeedbackHistory from './FeedbackHistory';
import FeedbackModal from './FeedbackModal';
import GeneratedOutfitList, { type ActionFailure, type PendingAction } from './GeneratedOutfitList';
import ItemUpdates from './ItemUpdates';
import type { UncomfortableAnswer } from './UncomfortablePiece';

interface GeneratedOutfitsProps {
  generated: ReturnType<typeof useGeneratedOutfits>;
  items: WardrobeItem[];
  /** Goes up with each new or restored set, which is then brought into view, because the form fills the screen. */
  setsMade: number;
  /** Called when an outfit was saved, or no longer is. */
  onSavedChange: () => void;
  onItemUpdated: (item: WardrobeItem) => void;
  apiUrl: string;
  /** What they were made for, shown above them. */
  planLine?: React.ReactNode;
  /** Shown under the outfits. */
  children?: React.ReactNode;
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

/** Runs what a button on an outfit does, and keeps why it failed for that outfit to show. */
function useOutfitAction(setsMade: number) {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [failure, setFailure] = useState<(ActionFailure & { setsMade: number }) | null>(null);

  const run = async (action: PendingAction, work: () => Promise<void>) => {
    setPending(action);
    setFailure(null);
    try {
      await work();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Something went wrong. Please try again.';
      setFailure({ index: action.index, message, setsMade });
    } finally {
      setPending(null);
    }
  };

  // A failure says nothing about the outfits of a later set
  return { pending, failure: failure?.setsMade === setsMade ? failure : null, run };
}

/** The latest outfits, to save or rate, and what the user said about earlier ones. */
const GeneratedOutfits: React.FC<GeneratedOutfitsProps> = props => {
  const { generated, items, setsMade, onSavedChange, onItemUpdated, apiUrl, planLine, children } = props;
  const { outfits, warning } = generated;
  const ratings = useOutfitRatings({ generated, items, onSavedChange });
  const { pending, failure, run } = useOutfitAction(setsMade);
  /** The outfit that the user is saying more about. */
  const [explaining, setExplaining] = useState<{ index: number; type: FeedbackType } | null>(null);
  const [newDislikeId, setNewDislikeId] = useState<string>();
  const pictures = useOutfitPictures();
  const runLike = (index: number, work: () => Promise<void>) => run({ index, name: 'like' }, work);
  const { changing, setChanging, keep, keepChanged } = useOutfitKeeping({ outfits, items, ratings, runLike, pictures });
  const section = useBringIntoView(setsMade);

  const handleExplain = async (text: string, uncomfortable?: UncomfortableAnswer) => {
    if (!explaining) return;
    const { index } = explaining;
    const { likeId } = outfits[index];
    const reason = text.trim() || undefined;
    if (uncomfortable) await saveComfort(items, uncomfortable, onItemUpdated);
    if (explaining.type === 'dislike') {
      setNewDislikeId(await ratings.dislike(index, reason));
    } else if (likeId && reason) {
      await ratings.explain(likeId, reason);
    }
    setExplaining(null);
  };

  const handleDeleteFeedback = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this feedback?')) return;
    await ratings.removeFeedback(id);
  };

  const renderItemUpdates = (dislikeId: string) => (
    <ItemUpdates {...{ dislikeId, items, onItemUpdated, apiUrl }} isNew={dislikeId === newDislikeId} />
  );

  const explainedTitles = explaining ? outfits[explaining.index]?.items ?? [] : [];

  return (
    <>
      {outfits.length > 0 && (
        <div className="generated-outfits-section" ref={section} tabIndex={-1}>
          {planLine}
          {warning && <p className="generated-outfits-warning">{warning}</p>}
          <GeneratedOutfitList
            outfits={outfits}
            items={items}
            pending={pending}
            failure={failure}
            explainedFeedback={ratings.history.filter(entry => entry.feedback).map(({ id }) => id)}
            onLike={keep}
            onExplain={(index, type) => setExplaining({ index, type })}
            onUndoLike={index => run({ index, name: 'undo' }, () => ratings.undoLike(index))}
            onUndoDislike={(index, dislikeId) => run({ index, name: 'undo' }, () => ratings.removeFeedback(dislikeId))}
            onChange={setChanging}
            pictures={pictures}
            newDislikeId={newDislikeId}
            renderItemUpdates={renderItemUpdates}
            apiUrl={apiUrl}
          />
        </div>
      )}
      {children}

      {changing !== null && (
        <ChangeOutfitDialog
          original={ownedItems(findOutfitPieces({ itemIds: [], itemTitles: outfits[changing].items }, items))}
          {...{ items, pictures, apiUrl }}
          saveLabel="Like and save"
          onSave={itemIds => keepChanged(changing, itemIds)}
          onClose={() => setChanging(null)}
        />
      )}

      <FeedbackModal
        isOpen={explaining !== null}
        onClose={() => setExplaining(null)}
        onSubmit={handleExplain}
        type={explaining?.type ?? 'like'}
        outfitItems={explainedTitles}
        wornPieces={findWornPieces(explainedTitles, items)}
        apiUrl={apiUrl}
      />

      <FeedbackHistory history={ratings.history} items={items} onDelete={handleDeleteFeedback} />
    </>
  );
};

export default GeneratedOutfits;
