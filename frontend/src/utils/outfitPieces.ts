import type { WardrobeItem } from '../App';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { formatTitleForDisplay, normalizeTitleForMatch } from './itemTitles';

export interface OutfitPiece {
  title: string;
  /** Missing when nothing but the title is known, as for items deleted before the app kept them. */
  item?: WardrobeItem;
  isDeleted: boolean;
}

export interface OutfitWithPieces {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
}

export const knownItems = (pieces: OutfitPiece[]): WardrobeItem[] => pieces.flatMap(({ item }) => item ?? []);

export const ownedItems = (pieces: OutfitPiece[]): WardrobeItem[] => knownItems(pieces.filter(({ isDeleted }) => !isDeleted));

/** The order people get dressed in, roughly. Anything else comes after these. */
const CATEGORY_ORDER = ['Outerwear', 'Tops', 'Dresses', 'Bottoms', 'Shoes', 'Bags', 'Jewelry'];

const position = ({ item }: OutfitPiece): number => {
  const index = item ? CATEGORY_ORDER.indexOf(item.category) : -1;
  return index === -1 ? CATEGORY_ORDER.length : index;
};

/** The clothes in an outfit. New outfits, and saved ones from before items had ids, only know them by title. */
export function findOutfitPieces(
  { itemIds, itemTitles, deletedItems = [] }: Pick<SavedOutfit, 'itemIds' | 'itemTitles' | 'deletedItems'>,
  items: WardrobeItem[]
): OutfitPiece[] {
  const pieces = itemIds.length
    ? itemIds.map((id, index) => ({
        id,
        title: formatTitleForDisplay(itemTitles[index] ?? 'Deleted item'),
        item: items.find(item => item.id === id),
      }))
    : itemTitles.map(title => ({
        id: undefined,
        title: formatTitleForDisplay(title),
        item: items.find(item => normalizeTitleForMatch(item.title) === normalizeTitleForMatch(title)),
      }));

  return pieces
    .map(({ id, title, item: owned }) => {
      const item = owned ?? deletedItems.find(deleted => deleted.id === id);
      return { title: item?.title ?? title, item, isDeleted: !owned };
    })
    .sort((a, b) => position(a) - position(b));
}
