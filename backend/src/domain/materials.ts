import type { WardrobeFabricOption, WardrobeItem } from './wardrobeItem';
import { CLOTHS } from './attributeOptions';

/**
 * The materials that suit items which are not clothes. `frontend/src/constants/materials.ts` offers the
 * same ones in the forms.
 */
const JEWELRY: WardrobeFabricOption[] = [
  'metal', 'silver', 'gold', 'silver-plated', 'gold-plated', 'platinum', 'titanium', 'stainless-steel', 'brass',
  'cord', 'string', 'leather', 'silk', 'velvet', 'beads', 'stone', 'gemstone', 'diamond', 'crystal', 'pearl', 'shell',
  'enamel', 'glass', 'resin', 'wood', 'ceramic', 'plastic', 'rubber',
];
const SHOES: WardrobeFabricOption[] = [
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'synthetic', 'knit', 'rubber', 'cotton', 'denim',
  'wool', 'silk', 'satin', 'velvet', 'shearling', 'straw', 'wood', 'plastic',
];
const BAGS: WardrobeFabricOption[] = [
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'polyester', 'synthetic', 'cotton', 'denim', 'wool',
  'silk', 'satin', 'velvet', 'knit', 'shearling', 'straw', 'beads', 'metal', 'plastic',
];
const BELTS: WardrobeFabricOption[] = [
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'cotton', 'silk', 'cord', 'metal', 'beads',
];
const SUNGLASSES: WardrobeFabricOption[] = ['acetate', 'plastic', 'metal', 'titanium', 'stainless-steel', 'nylon', 'wood'];
/** Watches, hair clips and jewelry that was saved as an accessory. */
const OTHER_ACCESSORIES: WardrobeFabricOption[] = [
  ...JEWELRY, 'suede', 'faux-leather', 'canvas', 'cotton', 'satin', 'wool', 'nylon', 'acetate', 'knit',
];

const BY_CATEGORY: Record<string, WardrobeFabricOption[]> = { Jewelry: JEWELRY, Shoes: SHOES, Bags: BAGS };
const BY_ACCESSORY: Record<string, WardrobeFabricOption[]> = {
  Belt: BELTS,
  Sunglasses: SUNGLASSES,
  'Hair Accessory': OTHER_ACCESSORIES,
  Other: OTHER_ACCESSORIES,
};

type ItemKind = Pick<WardrobeItem, 'category' | 'subCategory'>;

const materialsFor = ({ category, subCategory = 'Other' }: ItemKind): readonly WardrobeFabricOption[] =>
  (category === 'Accessories' ? BY_ACCESSORY[subCategory] : BY_CATEGORY[category]) ?? CLOTHS;

/** Leaves out what an item of this kind is not made of, such as synthetic for a ring. */
export function keepSuitable(materials: WardrobeFabricOption[], kind: ItemKind): WardrobeFabricOption[] {
  const suitable = materialsFor(kind);
  return materials.filter(material => suitable.includes(material));
}
