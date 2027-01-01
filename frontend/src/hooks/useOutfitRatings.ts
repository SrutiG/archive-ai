import type { WardrobeItem } from '../App';
import { findOutfitItems } from '../utils/findOutfitItems';
import { deleteOutfit, saveChangedOutfit, saveOutfit } from '../utils/saveOutfit';
import type { GeneratedOutfit, useGeneratedOutfits } from './useGeneratedOutfits';
import { useOutfitFeedback } from './useOutfitFeedback';

interface OutfitRatingsOptions {
  generated: ReturnType<typeof useGeneratedOutfits>;
  items: WardrobeItem[];
  /** Called when an outfit was saved, or no longer is. */
  onSavedChange: () => void;
}

const withoutFeedback = (outfit: GeneratedOutfit, id: string): GeneratedOutfit => ({
  ...outfit,
  likeId: outfit.likeId === id ? undefined : outfit.likeId,
  dislikeId: outfit.dislikeId === id ? undefined : outfit.dislikeId,
});

/** Likes and dislikes of the latest outfits. A liked outfit is also saved. Each action throws an error whose message can be shown. */
export function useOutfitRatings({ generated, items, onSavedChange }: OutfitRatingsOptions) {
  const { outfits, prompt, updateOutfits } = generated;
  const { history, send, explain, remove } = useOutfitFeedback();

  const mark = (index: number, change: Partial<GeneratedOutfit>) =>
    updateOutfits(current => current.map((outfit, i) => (i === index ? { ...outfit, ...change } : outfit)));

  /** Each half is marked at once, so that trying again after a failure does not repeat the half that worked. */
  const like = async (index: number) => {
    const outfit = outfits[index];
    if (!outfit.saved) {
      mark(index, { saved: true, savedId: await saveOutfit(outfit, items, prompt) });
      onSavedChange();
    }
    if (!outfit.likeId) {
      mark(index, { likeId: await send({ ...findOutfitItems(outfit.items, items), type: 'like', prompt }) });
    }
  };

  /** Saves the outfit with other pieces, and shows it in place of the one that the user started from. */
  const saveChange = async (index: number, itemIds: string[]) => {
    const changedFrom = findOutfitItems(outfits[index].items, items).itemIds;
    const saved = await saveChangedOutfit({ itemIds, changedFrom, prompt });
    const { itemTitles, justification = '', stylingSuggestions = [], worn, hairTip } = saved;
    mark(index, { items: itemTitles, justification, stylingSuggestions, worn, hairTip, saved: true, savedId: saved.id, likeId: undefined });
    onSavedChange();
    return { itemIds: saved.itemIds, itemTitles, changedFrom };
  };

  const likeChange = async (index: number, { itemIds, itemTitles }: { itemIds: string[]; itemTitles: string[] }) =>
    mark(index, { likeId: await send({ itemIds, itemTitles, type: 'like', prompt }) });

  /** Returns the id of the dislike. */
  const dislike = async (index: number, reason?: string): Promise<string> => {
    const dislikeId = await send({ ...findOutfitItems(outfits[index].items, items), type: 'dislike', feedback: reason, prompt });
    mark(index, { dislikeId });
    return dislikeId;
  };

  const removeFeedback = async (id: string) => {
    await remove(id);
    updateOutfits(current => current.map(outfit => withoutFeedback(outfit, id)));
  };

  const undoLike = async (index: number) => {
    const { savedId, likeId } = outfits[index];
    if (savedId) {
      await deleteOutfit(savedId);
      mark(index, { saved: false, savedId: undefined });
      onSavedChange();
    }
    if (likeId) await removeFeedback(likeId);
  };

  return { history, like, saveChange, likeChange, dislike, explain, undoLike, removeFeedback };
}
