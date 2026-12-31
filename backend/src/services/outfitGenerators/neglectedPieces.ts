import type { SeenOutfit, WardrobeItem } from '../../domain';
import { shuffled } from '../../shared/shuffled';

/** About four sets. Before that, most pieces have not had their turn yet, and none is neglected. */
const OUTFITS_BEFORE_A_PIECE_IS_NEGLECTED = 20;
/** Enough for the AI to find one that suits each outfit. */
const MAX_PIECES = 15;
/** Outfits from fewer pieces use nearly all of them anyway, and naming most of the wardrobe would say nothing. */
const SMALLEST_WARDROBE = 45;

/** The pieces that the person has seen in the fewest outfits. The AI returns to the same favorites when nothing tells it what it leaves out. */
export function findNeglectedPieces(wardrobe: WardrobeItem[], seenOutfits: SeenOutfit[]): WardrobeItem[] {
  if (wardrobe.length < SMALLEST_WARDROBE || seenOutfits.length < OUTFITS_BEFORE_A_PIECE_IS_NEGLECTED) return [];
  const timesSeen = new Map<string, number>();
  for (const id of seenOutfits.flatMap(({ itemIds }) => itemIds)) timesSeen.set(id, (timesSeen.get(id) ?? 0) + 1);
  const count = ({ id }: WardrobeItem): number => timesSeen.get(id) ?? 0;
  // Uncomfortable pieces are left out on purpose
  return shuffled(wardrobe.filter(({ comfort }) => comfort !== 'few-minutes'))
    .toSorted((a, b) => count(a) - count(b))
    .slice(0, MAX_PIECES);
}
