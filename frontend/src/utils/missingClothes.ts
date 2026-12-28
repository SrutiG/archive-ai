import type { WardrobeItem } from '../App';

const COVERED_BY_CATEGORY: Record<string, string[]> = {
  Tops: ['a top'],
  Bottoms: ['a bottom'],
  Dresses: ['a top', 'a bottom'],
  Swimwear: ['a top', 'a bottom'],
  Shoes: ['a pair of shoes'],
};

/** What to add before the first outfit can be made, such as "a pair of shoes". */
export function findMissingClothes(items: WardrobeItem[], wearsShoes: boolean): string[] {
  const covered = new Set(items.flatMap(({ category }) => COVERED_BY_CATEGORY[category] ?? []));
  const needed = wearsShoes ? ['a top', 'a bottom', 'a pair of shoes'] : ['a top', 'a bottom'];
  return needed.filter(piece => !covered.has(piece));
}

/** "a top, a bottom and a pair of shoes" */
export const listPieces = (pieces: string[]): string =>
  [pieces.slice(0, -1).join(', '), ...pieces.slice(-1)].filter(Boolean).join(' and ');
