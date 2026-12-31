import type { SeenOutfit } from './outfit';
import type { WardrobeItem } from './wardrobeItem';

/** About eight sets. A favorite comes back once other pieces have had their turn. */
const OUTFITS_COUNTED = 40;
/** Seen less often than this, a piece is not worn out yet. */
const TIMES_BEFORE_A_REST = 3;
/** With fewer of a kind, too little would be left to choose from. */
const SMALLEST_CHOICE = 3;

/** Never rested, because the other tops may not layer well or suit the heat. Outfits then had two tops that look the same. */
const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';

/** Pieces that can stand in for each other, such as two pairs of warm boots. */
const kindOf = ({ category, subCategory, warmth }: WardrobeItem): string => [category, subCategory, warmth].join('|');

/**
 * Leaves out the pieces that the person has seen most lately, at most half of each kind. The AI returns to the same
 * favorites even when it is told how often each piece was in an outfit.
 */
export function restFavorites(wardrobe: WardrobeItem[], seenOutfits: SeenOutfit[], selectedItems: WardrobeItem[]): WardrobeItem[] {
  const timesSeen = new Map<string, number>();
  for (const id of seenOutfits.slice(0, OUTFITS_COUNTED).flatMap(({ itemIds }) => itemIds)) timesSeen.set(id, (timesSeen.get(id) ?? 0) + 1);
  const count = ({ id }: WardrobeItem): number => timesSeen.get(id) ?? 0;

  const rested = [...new Set(wardrobe.filter(piece => !isTop(piece)).map(kindOf))]
    .map(kind => wardrobe.filter(piece => kindOf(piece) === kind))
    .filter(({ length }) => length >= SMALLEST_CHOICE)
    .flatMap(pieces => pieces.toSorted((a, b) => count(b) - count(a)).slice(0, Math.floor(pieces.length / 2)))
    .filter(piece => count(piece) >= TIMES_BEFORE_A_REST && !selectedItems.includes(piece));
  return wardrobe.filter(piece => !rested.includes(piece));
}
