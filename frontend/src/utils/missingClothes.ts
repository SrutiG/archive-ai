import type { WardrobeItem } from '../App';

const COVERED_BY_CATEGORY: Record<string, string[]> = {
  Tops: ['a top'],
  Bottoms: ['a bottom'],
  Dresses: ['a top', 'a bottom'],
  Swimwear: ['a top', 'a bottom'],
  // Can be either, and the server checks which before it makes anything
  Activewear: ['a top', 'a bottom'],
  Shoes: ['a pair of shoes'],
};

/** What to add before the first outfit can be made, such as "a pair of shoes". */
export function findMissingClothes(items: WardrobeItem[]): string[] {
  const covered = new Set(items.flatMap(({ category }) => COVERED_BY_CATEGORY[category] ?? []));
  return ['a top', 'a bottom', 'a pair of shoes'].filter(piece => !covered.has(piece));
}
