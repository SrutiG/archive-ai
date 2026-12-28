import type { WardrobeItem } from '../App';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { formatTitleForDisplay, normalizeTitleForMatch } from './itemTitles';

export interface OutfitPiece {
  title: string;
  /** Missing when the item has been deleted from the wardrobe. */
  item?: WardrobeItem;
}

export interface OutfitWithPieces {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
}

export const ownedItems = (pieces: OutfitPiece[]): WardrobeItem[] => pieces.flatMap(({ item }) => item ?? []);

/** The order people get dressed in, roughly. Anything else comes after these. */
const CATEGORY_ORDER = ['Outerwear', 'Tops', 'Dresses', 'Bottoms', 'Shoes', 'Bags', 'Jewelry'];

const position = ({ item }: OutfitPiece): number => {
  const index = item ? CATEGORY_ORDER.indexOf(item.category) : -1;
  return index === -1 ? CATEGORY_ORDER.length : index;
};

/** The clothes in an outfit. New outfits, and saved ones from before items had ids, only know them by title. */
export function findOutfitPieces({ itemIds, itemTitles }: Pick<SavedOutfit, 'itemIds' | 'itemTitles'>, items: WardrobeItem[]): OutfitPiece[] {
  const pieces: OutfitPiece[] = itemIds.length
    ? itemIds.map((id, index) => ({
        title: formatTitleForDisplay(itemTitles[index] ?? 'Deleted item'),
        item: items.find(item => item.id === id),
      }))
    : itemTitles.map(title => ({
        title: formatTitleForDisplay(title),
        item: items.find(item => normalizeTitleForMatch(item.title) === normalizeTitleForMatch(title)),
      }));

  return pieces
    .map(piece => ({ ...piece, title: piece.item?.title ?? piece.title }))
    .sort((a, b) => position(a) - position(b));
}
