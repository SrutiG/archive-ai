import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserProfile } from '../App';
import { apiGet } from '../utils/api';
import { inTurns } from '../utils/inTurns';
import { readJson } from '../utils/readJson';
import { OUTFIT_PICTURES, requestPicture } from './useOutfitPicture';
import { SAVED_OUTFITS } from './useSavedOutfits';

interface OutfitPictures {
  pictures: { itemIds: string[]; imageUrl: string }[];
  /** How many new pictures the user can still make today. */
  remaining: number;
  /** Who wears the outfit in a new picture. */
  figure: NonNullable<UserProfile['visualizeOn']>;
}

/** Few, because the server has little memory for opening the photos that a picture is drawn from. */
const DRAWN_AT_ONCE = 2;

/** The same pieces in any order are the same outfit. */
const outfitKey = (itemIds: string[]): string => [...itemIds].sort().join(' ');

const withNewPicture = (known: OutfitPictures, itemIds: string[], imageUrl: string): OutfitPictures => ({
  ...known,
  pictures: [...known.pictures, { itemIds, imageUrl }],
  remaining: Math.max(0, known.remaining - 1),
});

/** The pictures of outfits that are already made, and ways to make more. Only `draw` and `drawIfMissing` cost money. */
export function useOutfitPictures() {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: OUTFIT_PICTURES,
    queryFn: () => readJson<OutfitPictures>(apiGet('/api/outfits/pictures')),
  });
  const [beingDrawn, setBeingDrawn] = useState<string[]>([]);
  const [failures, setFailures] = useState<Record<string, string>>({});

  const drawOne = async (itemIds: string[], changedFrom?: string[]) => {
    const key = outfitKey(itemIds);
    try {
      const { imageUrl } = await requestPicture({ itemIds, redraw: false, changedFrom });
      if (queryClient.getQueryData(OUTFIT_PICTURES)) {
        // Not loaded again, because new links would make the browser download every picture again
        queryClient.setQueryData<OutfitPictures>(OUTFIT_PICTURES, known => known && withNewPicture(known, itemIds, imageUrl));
      } else {
        void queryClient.invalidateQueries({ queryKey: OUTFIT_PICTURES });
      }
      void queryClient.invalidateQueries({ queryKey: SAVED_OUTFITS });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to visualize the outfit';
      setFailures(current => ({ ...current, [key]: message }));
    } finally {
      setBeingDrawn(current => current.filter(other => other !== key));
    }
  };

  /** `changedFrom` is the outfit that the user changed into these. */
  const draw = async (outfits: string[][], changedFrom?: string[]) => {
    const keys = outfits.map(outfitKey);
    setBeingDrawn(current => [...current, ...keys]);
    setFailures(current => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
    await inTurns(outfits, itemIds => drawOne(itemIds, changedFrom), DRAWN_AT_ONCE);
  };

  const find = (itemIds: string[]) => {
    const key = outfitKey(itemIds);
    return {
      imageUrl: data?.pictures.find(picture => outfitKey(picture.itemIds) === key)?.imageUrl,
      isBeingDrawn: beingDrawn.includes(key),
      failure: failures[key],
    };
  };

  /** For an outfit that was saved just now, so that every saved outfit has a picture. */
  const drawIfMissing = async (itemIds: string[], changedFrom?: string[]) => {
    const { imageUrl, isBeingDrawn } = find(itemIds);
    if (!imageUrl && !isBeingDrawn && data?.remaining !== 0) await draw([itemIds], changedFrom);
  };

  return { remaining: data?.remaining, isOnMe: data?.figure === 'me', draw, drawIfMissing, find };
}

export type OutfitPictureState = ReturnType<ReturnType<typeof useOutfitPictures>['find']>;
