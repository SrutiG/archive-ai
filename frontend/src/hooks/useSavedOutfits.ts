import { useCallback, useEffect, useState } from 'react';
import { apiDelete, apiGet } from '../utils/api';

export interface SavedOutfit {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string;
}

export function useSavedOutfits(userId: string | undefined) {
  const [outfits, setOutfits] = useState<SavedOutfit[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiGet('/api/outfits/saved');
      if (!response.ok) {
        throw new Error(`Loading saved outfits failed with status ${response.status}`);
      }
      const saved: SavedOutfit[] = await response.json();
      // Outfits saved before items had ids come without them
      setOutfits(saved.map(outfit => ({ ...outfit, itemIds: outfit.itemIds ?? [], itemTitles: outfit.itemTitles ?? [] })));
      setLoadFailed(false);
    } catch (error) {
      console.error('Could not load saved outfits:', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      reload();
    }
  }, [userId, reload]);

  /** Returns false if the outfit could not be deleted. */
  const remove = useCallback(async (id: string): Promise<boolean> => {
    try {
      const response = await apiDelete(`/api/outfits/saved/${id}`);
      if (!response.ok) {
        throw new Error(`Deleting a saved outfit failed with status ${response.status}`);
      }
      setOutfits(current => current.filter(outfit => outfit.id !== id));
      return true;
    } catch (error) {
      console.error('Could not delete a saved outfit:', error);
      return false;
    }
  }, []);

  return { outfits, loading, loadFailed, reload, remove };
}
