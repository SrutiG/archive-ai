import type { WardrobeItem } from '../App';
import { HAT_TYPES, WARM_OR_NOT_HATS } from '../constants/hats';
import { BOTTOM_LENGTHS, PANTS_LENGTHS, SKIRT_LENGTHS, TOP_LENGTHS } from '../constants/silhouetteGroups';

export type ItemKind = Pick<WardrobeItem, 'category' | 'subCategory'>;

const CLOTHES = ['Tops', 'Bottoms', 'Dresses', 'Dresses & One-Pieces', 'Outerwear'];
/** Leaves out "Other", which holds jewelry that was saved as an accessory. */
const WARM_OR_NOT_ACCESSORIES = ['Beanie', 'Earmuffs', 'Headband', ...WARM_OR_NOT_HATS, 'Scarf', 'Gloves', 'Tights', 'Socks'];

/** Whether pieces of this kind can be warmer or cooler, so that it is worth asking. */
export function canBeWarm({ category, subCategory = '' }: ItemKind): boolean {
  if (category === 'Accessories') return WARM_OR_NOT_ACCESSORIES.includes(subCategory);
  return category === 'Shoes' || CLOTHES.includes(category);
}

/** Whether it goes on the body, so that it can feel good or bad to wear. */
export const isWorn = ({ category }: ItemKind): boolean => category !== 'Bags';

/** Whether to ask how long it is comfortable. Leaves out what is hardly felt, such as a ring or a belt. */
export const canBeUncomfortable = (item: ItemKind): boolean => canBeWarm(item) || HAT_TYPES.includes(item.subCategory ?? '');

/** Boots may be lined, but nobody asks how warm a sandal is. Those are for hot days or they are not. */
export const isOnlyForHotDaysOrNot = ({ category, subCategory }: ItemKind): boolean =>
  category === 'Shoes' && !isBoot({ category, subCategory });

/** Anyone may wear these open over a tee, or under a sweater. Cardigans are saved as sweaters, and sometimes as jackets. */
const goesWithLayers = ({ category, subCategory = '', title }: WardrobeItem): boolean =>
  ['Sweaters', 'Button-Ups', 'Vest'].includes(subCategory) ||
  (['Tops', 'Outerwear'].includes(category) && /cardigan/i.test(title));

export const isSeeThrough = ({ sheerness }: WardrobeItem): boolean => sheerness === 'sheer' || sheerness === 'semi-sheer';

/** Whether to ask how it goes with other tops. A tee is not asked about, because everyone knows. */
export const canBeLayered = (item: WardrobeItem): boolean =>
  item.category !== 'Bottoms' && CLOTHES.includes(item.category) && (goesWithLayers(item) || isSeeThrough(item));

/** Whether pieces of this kind can be casual or formal. Nobody has a formal swimsuit. */
export const canBeDressy = ({ category }: ItemKind): boolean =>
  category === 'Shoes' || CLOTHES.includes(category);

/** Overalls hang from the shoulders, so nobody thinks about where the waist sits. */
export const hasRise = ({ category, subCategory }: ItemKind): boolean =>
  category === 'Bottoms' && subCategory !== 'Overalls';

/** Leaves out leggings, which all have the same legs, and kinds that may turn out to be a skirt. */
export const hasLegShape = ({ category, subCategory = '' }: ItemKind): boolean =>
  category === 'Bottoms' && ['Pants', 'Jeans', 'Joggers', 'Overalls'].includes(subCategory);

/** Leaves out sneakers and flats, whose names already say it. */
export const canHaveHeel = ({ category, subCategory = '' }: ItemKind): boolean =>
  category === 'Shoes' && ['Boots', 'Heels', 'Sandals', 'Other'].includes(subCategory);

export const isBoot = ({ category, subCategory }: ItemKind): boolean => category === 'Shoes' && subCategory === 'Boots';

/** The lengths that a piece of this kind comes in. None when its name already says it, as for shorts. */
export function getLengths({ category, subCategory = '' }: ItemKind): string[] {
  if (category === 'Tops' || category === 'Outerwear') {
    return subCategory === 'Bodysuits' ? [] : TOP_LENGTHS;
  }
  if (category !== 'Bottoms' || subCategory === 'Shorts') return [];
  if (subCategory === 'Skirt') return SKIRT_LENGTHS;
  return ['', 'Other'].includes(subCategory) ? BOTTOM_LENGTHS : PANTS_LENGTHS;
}
