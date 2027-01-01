import type { OutfitFeedback, SavedOutfit } from './outfit';
import { includesShoes, partsOf } from './outfitChecks';
import { breaksRule, type StyleRule } from './styleRule';
import type { WardrobeItem } from './wardrobeItem';

interface OpinionsOnOutfits {
  savedOutfits: SavedOutfit[];
  feedback: OutfitFeedback[];
  styleRules: StyleRule[];
}

/**
 * For each bottom or dress, by its id, the shoes that the person saved or liked an outfit of them with. Leaves out a
 * pair that a later rule keeps apart. In the order of the wardrobe and not by how often, so that no pair becomes the
 * usual answer.
 */
export function findLikedShoes(wardrobe: WardrobeItem[], { savedOutfits, feedback, styleRules }: OpinionsOnOutfits): Map<string, WardrobeItem[]> {
  const likes = feedback.filter(({ type }) => type === 'like');
  const likedOutfits = [
    ...savedOutfits.map(({ itemIds }) => itemIds),
    // Old feedback only points to the saved outfit
    ...likes.map(({ itemIds, outfit }) => (itemIds.length > 0 ? itemIds : outfit?.itemIds ?? [])),
  ];
  const allShoes = wardrobe.filter(item => includesShoes([item]));
  const bottoms = wardrobe.filter(item => partsOf(item).includes('bottom'));
  return new Map(
    bottoms.flatMap(bottom => {
      const wornWithIt = new Set(likedOutfits.filter(itemIds => itemIds.includes(bottom.id)).flat());
      const likedShoes = allShoes.filter(shoes => wornWithIt.has(shoes.id) && !styleRules.some(rule => breaksRule([bottom, shoes], rule)));
      return likedShoes.length > 0 ? [[bottom.id, likedShoes] as const] : [];
    })
  );
}
