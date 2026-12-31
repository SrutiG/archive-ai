import { HAT_TYPES } from './hats';
import type { WardrobeItem } from './wardrobeItem';

type OutfitPart = 'top' | 'bottom' | 'shoes' | 'bag' | 'other';

const PARTS_BY_CATEGORY: Record<string, OutfitPart[]> = {
  Tops: ['top'],
  Bottoms: ['bottom'],
  Dresses: ['top', 'bottom'],
  Swimwear: ['top', 'bottom'],
  Shoes: ['shoes'],
  Bags: ['bag'],
};

/** The parts of an outfit that an item covers. Outerwear covers none, because it goes over a top. */
export function partsOf(item: WardrobeItem): OutfitPart[] {
  return PARTS_BY_CATEGORY[item.category] ?? ['other'];
}

export const includesShoes = (items: WardrobeItem[]): boolean => items.some(item => partsOf(item).includes('shoes'));

/** The parts that an outfit needs and none of these items covers. */
export function findMissingParts(items: WardrobeItem[], needsShoes = true): OutfitPart[] {
  const required: OutfitPart[] = needsShoes ? ['top', 'bottom', 'shoes'] : ['top', 'bottom'];
  const covered = new Set(items.flatMap(partsOf));
  return required.filter(part => !covered.has(part));
}

/** Accessories that take each other's place, so an outfit has one from each group at most. */
const INTERCHANGEABLE_ACCESSORIES: string[][] = [[...HAT_TYPES, 'Beanie', 'Headband', 'Earmuffs'], ['Scarf'], ['Gloves'], ['Tie']];

/** Whether a person can wear all of these at once: one pair of shoes, one bag, one hat, one scarf, one pair of gloves and one tie at most. */
export function canBeWornTogether(items: WardrobeItem[]): boolean {
  const accessories = items.filter(item => item.category === 'Accessories');
  const groups = [
    items.filter(item => partsOf(item).includes('shoes')),
    items.filter(item => partsOf(item).includes('bag')),
    ...INTERCHANGEABLE_ACCESSORIES.map(kinds => accessories.filter(item => kinds.includes(item.subCategory ?? ''))),
  ];
  return groups.every(group => group.length <= 1);
}

/** Whether the items make one complete outfit that a person can put on. */
export const isWearable = (items: WardrobeItem[], needsShoes = true): boolean =>
  findMissingParts(items, needsShoes).length === 0 && canBeWornTogether(items);

/** Whether a piece that the person only wears on its own is worn with another top. Outerwear can go over anything. */
export function layersPieceWornAlone(items: WardrobeItem[]): boolean {
  const tops = items.filter(item => partsOf(item).includes('top'));
  return tops.length > 1 && tops.some(item => item.layering === 'alone');
}

/** Leggings do not count, because they go under anything. */
export const isPants = ({ category, subCategory }: WardrobeItem): boolean =>
  category === 'Bottoms' && subCategory !== 'Skirt' && subCategory !== 'Leggings';

export const isSkort = ({ title, description }: WardrobeItem): boolean => /\bskort/i.test(`${title} ${description ?? ''}`);

/** A skort has shorts built in, so it does not fit over pants. */
export const layersSkortOverPants = (items: WardrobeItem[]): boolean => items.some(isPants) && items.some(isSkort);

/** Whether a note talks about pants and the outfit has none, such as "wear it over the pants". */
export const mentionsMissingPants = (note: string, items: WardrobeItem[]): boolean =>
  /\b(pants|trousers|jeans|joggers|sweatpants)\b/i.test(note) && !items.some(isPants);

const ACCESSORY_CATEGORIES = ['Accessories', 'Bags', 'Jewelry'];

/** From this share of clothes in common, one outfit looks like a repeat of the other. */
const REPEAT_SHARE = 0.6;

/**
 * Whether two outfits are the same apart from a detail, such as the shoes or the jewelry. Pieces that
 * the user asked for in every outfit do not count, because the rest is all that can differ.
 */
export const isRepeat = (outfit: WardrobeItem[], earlier: WardrobeItem[], required: WardrobeItem[] = []): boolean =>
  shareInCommon(outfit, earlier, required) >= REPEAT_SHARE;

/** Whether two outfits have exactly the same clothes, whatever the shoes and accessories. */
export const hasSameClothes = (outfit: WardrobeItem[], earlier: WardrobeItem[], required: WardrobeItem[] = []): boolean =>
  shareInCommon(outfit, earlier, required) === 1;

/** From 0 to 1. Leaves out the required pieces. */
function shareInCommon(outfit: WardrobeItem[], earlier: WardrobeItem[], required: WardrobeItem[]): number {
  const [clothes, earlierClothes] = [outfit, earlier].map(items => clothesIn(items.filter(item => !required.includes(item))));
  const shared = [...clothes].filter(id => earlierClothes.has(id)).length;
  const all = new Set([...clothes, ...earlierClothes]).size;
  return all === 0 ? 1 : shared / all;
}

/** Tops, bottoms, dresses and outerwear, by id. */
export const clothesIn = (items: WardrobeItem[]): Set<string> =>
  new Set(
    items
      .filter(item => item.category !== 'Shoes' && !ACCESSORY_CATEGORIES.includes(item.category))
      .map(item => item.id)
  );
