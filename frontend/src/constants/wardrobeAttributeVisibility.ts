import { canBeWarm, type ItemKind } from '../utils/questionFit';

export type WardrobeAttributeId =
  | 'colors'
  | 'fabrics'
  | 'pattern'
  | 'silhouettes'
  | 'fit'
  | 'warmth'
  | 'sheerness'
  | 'layering'
  | 'formalities'
  | 'styleTags'
  | 'seasons'
  | 'occasions'
  | 'brand'
  | 'careNotes';

const APPAREL_WITH_SILHOUETTE: WardrobeAttributeId[] = [
  'colors',
  'fabrics',
  'pattern',
  'silhouettes',
  'fit',
  'warmth',
  'sheerness',
  'layering',
  'formalities',
  'styleTags',
  'seasons',
  'occasions',
  'brand',
  'careNotes',
];

/** Layering is about tops with other tops. */
const BOTTOMS_ATTRIBUTES = APPAREL_WITH_SILHOUETTE.filter(attribute => attribute !== 'layering');

const FOOTWEAR_ATTRIBUTES: WardrobeAttributeId[] = [
  'colors',
  'fabrics',
  'pattern',
  'silhouettes',
  'warmth',
  'styleTags',
  'formalities',
  'seasons',
  'occasions',
  'brand',
  'careNotes',
];

/** Bags too. How warm or see-through a piece is depends on the kind of accessory. */
const ACCESSORY_ATTRIBUTES: WardrobeAttributeId[] = [
  'colors',
  'fabrics',
  'pattern',
  'styleTags',
  'formalities',
  'seasons',
  'occasions',
  'brand',
  'careNotes',
];
const ACCESSORIES_WITH_SHEERNESS = ['Tights', 'Socks', 'Scarf', 'Gloves'];

const JEWELRY_ATTRIBUTES = ACCESSORY_ATTRIBUTES.filter(
  attribute => attribute !== 'pattern' && attribute !== 'seasons'
);

const SLEEPWEAR_ATTRIBUTES = APPAREL_WITH_SILHOUETTE.filter(attribute => attribute !== 'formalities' && attribute !== 'layering');
const SWIMWEAR_ATTRIBUTES = SLEEPWEAR_ATTRIBUTES.filter(
  attribute => attribute !== 'warmth' && attribute !== 'sheerness'
);

/** The rest are tops, dresses and outerwear, which have every detail. */
const ATTRIBUTES_BY_CATEGORY: Record<string, WardrobeAttributeId[]> = {
  'Underwear & Sleepwear': SLEEPWEAR_ATTRIBUTES,
  Swimwear: SWIMWEAR_ATTRIBUTES,
  Bottoms: BOTTOMS_ATTRIBUTES,
  Shoes: FOOTWEAR_ATTRIBUTES,
  Bags: ACCESSORY_ATTRIBUTES,
  Jewelry: JEWELRY_ATTRIBUTES,
};

function getAccessoryAttributes(accessory: ItemKind): WardrobeAttributeId[] {
  const attributes = [...ACCESSORY_ATTRIBUTES];
  if (canBeWarm(accessory)) attributes.push('warmth');
  if (ACCESSORIES_WITH_SHEERNESS.includes(accessory.subCategory ?? '')) attributes.push('sheerness');
  return attributes;
}

/** The details that make sense for this kind of item. Nobody has see-through sunglasses. */
export function getVisibleAttributes(item: ItemKind): WardrobeAttributeId[] {
  if (item.category === 'Accessories') return getAccessoryAttributes(item);
  return ATTRIBUTES_BY_CATEGORY[item.category] ?? APPAREL_WITH_SILHOUETTE;
}
