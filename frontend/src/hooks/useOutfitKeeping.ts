import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { findOutfitItems } from '../utils/findOutfitItems';
import type { useOutfitPictures } from './useOutfitPictures';
import type { useOutfitRatings } from './useOutfitRatings';

interface OutfitKeepingOptions {
  outfits: { items: string[] }[];
  items: WardrobeItem[];
  ratings: ReturnType<typeof useOutfitRatings>;
  /** Runs what keeps an outfit, and shows on that outfit why it failed. */
  runLike: (index: number, work: () => Promise<void>) => Promise<void>;
  pictures: ReturnType<typeof useOutfitPictures>;
}

/** Keeps an outfit as it is or with other pieces. Each one that is kept gets a picture. */
export function useOutfitKeeping({ outfits, items, ratings, runLike, pictures }: OutfitKeepingOptions) {
  /** The outfit whose pieces the user is changing. */
  const [changing, setChanging] = useState<number | null>(null);

  const keep = (index: number) =>
    runLike(index, async () => {
      await ratings.like(index);
      void pictures.drawIfMissing(findOutfitItems(outfits[index].items, items).itemIds);
    });

  const keepChanged = async (index: number, itemIds: string[]) => {
    const saved = await ratings.saveChange(index, itemIds);
    setChanging(null);
    void pictures.drawIfMissing(itemIds, saved.changedFrom);
    // It is saved by now, so the outfit says so if only the like fails
    await runLike(index, () => ratings.likeChange(index, saved));
  };

  return { changing, setChanging, keep, keepChanged };
}
