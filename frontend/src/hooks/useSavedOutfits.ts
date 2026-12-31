import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { apiDelete, apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';
import { reportFailure } from '../utils/errorReports';
import type { WornPiece } from './useGeneratedOutfits';

export interface SavedOutfit {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string;
  /** What the user wrote about it. Only older outfits have this. */
  notes?: string;
  justification?: string;
  stylingSuggestions?: string[];
  worn?: WornPiece[];
  hairTip?: string;
  /** The picture of the outfit, if the user has visualized it. */
  pictureUrl?: string;
  /** Its pieces that the user has deleted from the wardrobe since. */
  deletedItems?: WardrobeItem[];
}

export const SAVED_OUTFITS = ['saved outfits'];
const NO_OUTFITS: SavedOutfit[] = [];

async function loadSavedOutfits(): Promise<SavedOutfit[]> {
  const saved = await readJson<SavedOutfit[]>(apiGet('/api/outfits/saved'));
  // Outfits saved before items had ids come without them
  return saved.map(outfit => ({ ...outfit, itemIds: outfit.itemIds ?? [], itemTitles: outfit.itemTitles ?? [] }));
}

export function useSavedOutfits() {
  const queryClient = useQueryClient();
  const { data, isFetching, isError, refetch } = useQuery({ queryKey: SAVED_OUTFITS, queryFn: loadSavedOutfits });

  /** Returns false if the outfit could not be deleted. */
  const remove = useCallback(async (id: string): Promise<boolean> => {
    try {
      const response = await apiDelete(`/api/outfits/saved/${id}`);
      if (!response.ok) {
        throw new Error(`Deleting a saved outfit failed with status ${response.status}`);
      }
      queryClient.setQueryData<SavedOutfit[]>(SAVED_OUTFITS, outfits => outfits?.filter(outfit => outfit.id !== id));
      return true;
    } catch (error) {
      reportFailure('Could not delete a saved outfit', error);
      return false;
    }
  }, [queryClient]);

  return { outfits: data ?? NO_OUTFITS, loading: isFetching && !data, loadFailed: isError, reload: refetch, remove };
}
