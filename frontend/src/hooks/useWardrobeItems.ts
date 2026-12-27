import { useCallback, useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiGet } from '../utils/api';

/** Loads the signed-in user's items. A failed load sets `loadFailed`, so it never looks like an empty wardrobe. */
export function useWardrobeItems(userId: string | undefined) {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const response = await apiGet('/api/items');
      if (!response.ok) {
        throw new Error(`Loading items failed with status ${response.status}`);
      }
      setItems(await response.json());
      setLoadFailed(false);
    } catch (error) {
      console.error('Could not load the wardrobe:', error);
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

  const replaceItem = useCallback((updated: WardrobeItem) => {
    setItems(current => current.map(item => (item.id === updated.id ? updated : item)));
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems(current => current.filter(item => item.id !== id));
  }, []);

  return { items, loading, loadFailed, reload, replaceItem, removeItem };
}
