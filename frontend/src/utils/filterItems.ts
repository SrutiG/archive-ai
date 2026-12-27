import type { WardrobeItem } from '../App';

interface ItemFilter {
  search: string;
  category: string | null;
}

const searchableText = (item: WardrobeItem): string =>
  [item.title, item.brand, item.category, item.subCategory, item.description, item.pattern]
    .concat(item.colors, item.fabrics, item.seasons, item.occasions, item.styleTags)
    .join(' ')
    .toLowerCase();

/** Keeps items in the category that contain every word of the search, in any order. */
export function filterItems(items: WardrobeItem[], { search, category }: ItemFilter): WardrobeItem[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(item => {
    if (category && item.category !== category) {
      return false;
    }
    const text = searchableText(item);
    return words.every(word => text.includes(word));
  });
}
