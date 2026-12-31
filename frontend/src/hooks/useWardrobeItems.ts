import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';
import { SAVED_OUTFITS } from './useSavedOutfits';

const ITEMS = ['items'];
const NO_ITEMS: WardrobeItem[] = [];
/** Every load makes new links for private photos, so the browser downloads them all again. */
const FRESH_MS = 5 * 60 * 1000;

/** The signed-in user's items. A failed load sets `loadFailed`, so it never looks like an empty wardrobe. */
export function useWardrobeItems() {
  const queryClient = useQueryClient();
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: ITEMS,
    queryFn: () => readJson<WardrobeItem[]>(apiGet('/api/items')),
    staleTime: FRESH_MS,
  });

  const changeItems = useCallback(
    (change: (items: WardrobeItem[]) => WardrobeItem[]) => {
      queryClient.setQueryData<WardrobeItem[]>(ITEMS, items => items && change(items));
    },
    [queryClient]
  );
  const addItems = useCallback(
    (added: WardrobeItem[]) => changeItems(items => [...added, ...items]),
    [changeItems]
  );
  const replaceItem = useCallback(
    (updated: WardrobeItem) => changeItems(items => items.map(item => (item.id === updated.id ? updated : item))),
    [changeItems]
  );
  const removeItem = useCallback(
    (id: string) => {
      changeItems(items => items.filter(item => item.id !== id));
      // Saved outfits come with their deleted pieces
      void queryClient.invalidateQueries({ queryKey: SAVED_OUTFITS });
    },
    [changeItems, queryClient]
  );

  return {
    items: data ?? NO_ITEMS,
    loading: isFetching && !data,
    loadFailed: isError,
    reload: refetch,
    addItems,
    replaceItem,
    removeItem,
  };
}
