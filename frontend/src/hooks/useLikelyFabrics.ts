import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import { readJson } from '../utils/readJson';

/**
 * Has the server guess the material of items that have none, and adds the guesses to the items. The
 * wardrobe works the same without them, so a failure only means that nothing is asked until the next visit.
 */
export function useLikelyFabrics(items: WardrobeItem[], replaceItem: (item: WardrobeItem) => void) {
  const { data: guesses } = useQuery({
    queryKey: ['likely-fabrics'],
    queryFn: () => readJson<Record<string, WardrobeItem['likelyFabrics']>>(apiPost('/api/items/likely-fabrics', {})),
    enabled: items.some(item => item.category !== 'Jewelry' && !item.fabrics?.length && !item.likelyFabrics),
    staleTime: Infinity,
    retry: false,
  });

  useEffect(() => {
    if (!guesses) return;
    items
      .filter(item => item.id in guesses && !item.likelyFabrics)
      .forEach(item => replaceItem({ ...item, likelyFabrics: guesses[item.id] }));
  }, [guesses, items, replaceItem]);
}
