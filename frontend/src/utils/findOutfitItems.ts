import type { WardrobeItem } from '../App';
import { normalizeTitleForMatch } from './itemTitles';

/** The ids and titles of a generated outfit's items. Throws if one of them has left the wardrobe since. */
export function findOutfitItems(titles: string[], items: WardrobeItem[]): { itemIds: string[]; itemTitles: string[] } {
  const matches = titles.map(title => ({
    title,
    item: items.find(item => normalizeTitleForMatch(item.title) === normalizeTitleForMatch(title)),
  }));
  const missing = matches.filter(({ item }) => !item).map(({ title }) => title);
  if (missing.length > 0) {
    throw new Error(`Could not find the following items in your wardrobe: ${missing.join(', ')}`);
  }

  const found = matches.flatMap(({ item }) => (item ? [item] : []));
  return { itemIds: found.map(item => item.id), itemTitles: found.map(item => item.title) };
}
