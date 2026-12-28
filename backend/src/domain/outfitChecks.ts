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

const ACTIVEWEAR_BOTTOMS = ['Pants', 'Shorts', 'Leggings', 'Joggers', 'Skirt'];

/** The parts of an outfit that an item covers. Outerwear covers none, because it goes over a top. */
function partsOf(item: WardrobeItem): OutfitPart[] {
  if (item.category === 'Activewear') {
    return ACTIVEWEAR_BOTTOMS.includes(item.subCategory ?? '') ? ['bottom'] : ['top'];
  }
  return PARTS_BY_CATEGORY[item.category] ?? ['other'];
}

const REQUIRED_PARTS: OutfitPart[] = ['top', 'bottom', 'shoes'];

/** The parts that every outfit needs and none of these items covers. */
export function findMissingParts(items: WardrobeItem[]): OutfitPart[] {
  const covered = new Set(items.flatMap(partsOf));
  return REQUIRED_PARTS.filter(part => !covered.has(part));
}

/** Accessories that take each other's place, so an outfit has one from each group at most. */
const INTERCHANGEABLE_ACCESSORIES = [['Hat', 'Beanie', 'Headband', 'Earmuffs'], ['Scarf'], ['Gloves'], ['Tie']];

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
export const isWearable = (items: WardrobeItem[]): boolean =>
  findMissingParts(items).length === 0 && canBeWornTogether(items);

const ACCESSORY_CATEGORIES = ['Accessories', 'Bags', 'Jewelry'];

/** From this share of clothes in common, one outfit looks like a repeat of the other. */
const REPEAT_SHARE = 0.6;

/** Whether two outfits are the same apart from a detail, such as the shoes or the jewelry. */
export function isRepeat(outfit: WardrobeItem[], earlier: WardrobeItem[]): boolean {
  const clothes = clothesIn(outfit);
  const earlierClothes = clothesIn(earlier);
  const shared = [...clothes].filter(id => earlierClothes.has(id)).length;
  const all = new Set([...clothes, ...earlierClothes]).size;
  return all > 0 && shared / all >= REPEAT_SHARE;
}

const clothesIn = (items: WardrobeItem[]): Set<string> =>
  new Set(
    items
      .filter(item => item.category !== 'Shoes' && !ACCESSORY_CATEGORIES.includes(item.category))
      .map(item => item.id)
  );
