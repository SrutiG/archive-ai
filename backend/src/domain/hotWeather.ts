import type { WardrobeSubCategory } from '../wardrobeSubcategories';
import { findMissingParts, includesShoes, isPants, partsOf } from './outfitChecks';
import type { WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from './wardrobeItem';

/** In °F. The stylist's instructions name the same temperatures. */
export const HOT = 80;
const VERY_HOT = 90;

const LAYER_CATEGORIES = ['Tops', 'Dresses', 'Outerwear'];
const CLOTHES_CATEGORIES = [...LAYER_CATEGORIES, 'Bottoms'];
const HEAVY_FABRICS: WardrobeFabricOption[] = [
  'wool', 'cashmere', 'acrylic', 'fleece', 'shearling', 'faux-fur', 'velvet', 'leather', 'suede', 'faux-leather', 'patent-leather',
];
const AIRY_FABRICS: WardrobeFabricOption[] = ['linen', 'cotton', 'silk', 'chiffon', 'rayon', 'modal', 'tencel', 'cupro'];
const WARM_KINDS: WardrobeSubCategory[] = ['Boots', 'Joggers', 'Leggings', 'Tights', 'Beanie', 'Earmuffs', 'Gloves'];
const ABOVE_THE_CALF: WardrobeSilhouetteOption[] = ['mini', 'mid-thigh', 'knee-length'];

export const isVeryHot = (fahrenheit: number): boolean => fahrenheit >= VERY_HOT;

export const isLongPants = (item: WardrobeItem): boolean =>
  isPants(item) && item.subCategory !== 'Shorts' && !item.silhouettes?.some(shape => ABOVE_THE_CALF.includes(shape));

/** A shirt can be worn open, or with the arms out of its sleeves. */
const hasTightLongSleeves = ({ category, subCategory, silhouettes, fit }: WardrobeItem): boolean =>
  category === 'Tops' && subCategory !== 'Button-Ups' && Boolean(silhouettes?.includes('long-sleeve')) && (fit === 'slim' || fit === 'second-skin');

const needsAnotherTop = ({ category, sheerness, layering }: WardrobeItem): boolean =>
  category === 'Tops' && layering !== 'alone' && (sheerness === 'sheer' || (sheerness === 'semi-sheer' && layering === 'under'));

const isInHeavyFabric = ({ category, fabrics = [] }: WardrobeItem): boolean =>
  CLOTHES_CATEGORIES.includes(category) && fabrics.some(fabric => HEAVY_FABRICS.includes(fabric));

const isStuffyPants = (item: WardrobeItem): boolean =>
  isLongPants(item) && Boolean(item.fabrics?.some(fabric => !AIRY_FABRICS.includes(fabric)));

const isWarmKind = ({ subCategory }: WardrobeItem): boolean => subCategory !== undefined && WARM_KINDS.includes(subCategory);

/** The seasons say nothing here, because wool trousers are often marked for all of them. */
const TOO_WARM: Array<(item: WardrobeItem) => boolean> = [({ warmth }) => warmth === 'warm', isInHeavyFabric];
const TOO_WARM_FOR_GREAT_HEAT: typeof TOO_WARM = [
  ({ warmth }) => warmth === 'medium',
  ({ category }) => category === 'Outerwear',
  isWarmKind,
  isStuffyPants,
  hasTightLongSleeves,
  needsAnotherTop,
];

/** Whether a piece is light enough for hot weather. True for any piece on milder days. */
export function suitsHeat(item: WardrobeItem, fahrenheit: number): boolean {
  if (fahrenheit < HOT) return true;
  const reasons = isVeryHot(fahrenheit) ? [...TOO_WARM, ...TOO_WARM_FOR_GREAT_HEAT] : TOO_WARM;
  return !reasons.some(isTooWarm => isTooWarm(item));
}

/** Leaves out what is too warm, but keeps the picked pieces, and everything of a kind that the person only owns in warm versions. */
export function leaveOutWarmPieces(wardrobe: WardrobeItem[], fahrenheit: number, selectedItems: WardrobeItem[]): WardrobeItem[] {
  const isKept = (item: WardrobeItem) => selectedItems.includes(item) || suitsHeat(item, fahrenheit);
  const missing = findMissingParts(wardrobe.filter(isKept), includesShoes(wardrobe));
  return wardrobe.filter(item => isKept(item) || partsOf(item).some(part => missing.includes(part)));
}

/** Whether an outfit is light enough for the heat. The pieces that the person picked do not count against it. */
export const isCoolEnough = (items: WardrobeItem[], fahrenheit: number, selectedItems: WardrobeItem[]): boolean =>
  items.every(item => selectedItems.includes(item) || suitsHeat(item, fahrenheit)) &&
  (!isVeryHot(fahrenheit) || !hasExtraLayer(items, selectedItems));

/** Whether there is more than one layer on the upper body, apart from what the person picked. */
export function hasExtraLayer(items: WardrobeItem[], selectedItems: WardrobeItem[]): boolean {
  const layers = items.filter(({ category }) => LAYER_CATEGORIES.includes(category));
  const picked = layers.filter(item => selectedItems.includes(item));
  const needsTop = picked.every(item => item.category === 'Outerwear' || needsAnotherTop(item));
  return layers.length > picked.length + (needsTop ? 1 : 0);
}
