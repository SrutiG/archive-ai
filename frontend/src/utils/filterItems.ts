import type { WardrobeItem } from '../App';

interface ItemFilter {
  search: string;
  category: string | null;
}

export const searchableText = (item: WardrobeItem): string =>
  [item.title, item.brand, item.category, item.subCategory, item.description, item.pattern]
    .concat(item.colors, item.fabrics, item.seasons, item.occasions, item.styleTags)
    .join(' ');

/** True if the text contains every word of the search, in any order. */
export const matchesSearch = (text: string, search: string): boolean => {
  const lowerCaseText = text.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every(word => lowerCaseText.includes(word));
};

/** Keeps the items in the category that match the search. */
export function filterItems(items: WardrobeItem[], { search, category }: ItemFilter): WardrobeItem[] {
  return items.filter(
    item => (!category || item.category === category) && matchesSearch(searchableText(item), search)
  );
}
