import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { NO_FILTER } from '../utils/filterItems';

/** What the user is looking for in their wardrobe. */
export function useItemFilter(items: WardrobeItem[]) {
  const [filter, setFilter] = useState(NO_FILTER);
  // The last item of the chosen category may have been deleted or moved to another category
  const hasCategory = !filter.category || items.some(({ category }) => category === filter.category);
  return { filter: hasCategory ? filter : { ...NO_FILTER, search: filter.search }, setFilter };
}
