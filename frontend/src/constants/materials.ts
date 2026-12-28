import type { WardrobeFabricOption, WardrobeItem } from '../App';
import type { AutocompleteOption } from '../components/AttributeAutocomplete';
import { buildOptions } from './wardrobeAttributes';
import { HAT_TYPES } from './hats';

/** Materials to pick from at a glance, under a heading when there are several groups. */
export interface MaterialGroup {
  heading: string;
  materials: WardrobeFabricOption[];
}

type ItemKind = Pick<WardrobeItem, 'category' | 'subCategory'>;

const CLOTHS: WardrobeFabricOption[] = [
  'cotton', 'canvas', 'linen', 'silk', 'wool', 'cashmere', 'denim', 'leather', 'suede', 'knit', 'synthetic', 'chiffon',
  'satin', 'velvet', 'lace', 'modal', 'rayon', 'tencel', 'nylon', 'polyester', 'cupro', 'acetate', 'acrylic',
  'faux-leather', 'patent-leather', 'shearling', 'fleece', 'faux-fur', 'other',
];

/** Starts with what anyone can see. Few people know the exact metal. */
const JEWELRY: MaterialGroup[] = [
  {
    heading: 'Metal',
    materials: ['metal', 'silver', 'gold', 'silver-plated', 'gold-plated', 'platinum', 'titanium', 'stainless-steel', 'brass'],
  },
  { heading: 'Cord or strap', materials: ['cord', 'string', 'leather', 'silk', 'velvet'] },
  { heading: 'Beads and stones', materials: ['beads', 'stone', 'gemstone', 'diamond', 'crystal', 'pearl', 'shell'] },
  { heading: 'Something else', materials: ['enamel', 'glass', 'resin', 'wood', 'ceramic', 'plastic', 'rubber'] },
];

const oneGroup = (materials: WardrobeFabricOption[]): MaterialGroup[] => [{ heading: 'Materials', materials }];

const SHOES = oneGroup([
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'synthetic', 'knit', 'rubber', 'cotton', 'denim',
  'wool', 'silk', 'satin', 'velvet', 'shearling', 'straw', 'wood', 'plastic',
]);
const BAGS = oneGroup([
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'polyester', 'synthetic', 'cotton', 'denim', 'wool',
  'silk', 'satin', 'velvet', 'knit', 'shearling', 'straw', 'beads', 'metal', 'plastic',
]);
const BELTS = oneGroup([
  'leather', 'suede', 'patent-leather', 'faux-leather', 'canvas', 'nylon', 'cotton', 'silk', 'cord', 'metal', 'beads',
]);
const SUNGLASSES = oneGroup(['acetate', 'plastic', 'metal', 'titanium', 'stainless-steel', 'nylon', 'wood']);
/** What goes on the head, neck and hands. */
const SOFT_ACCESSORIES = oneGroup([
  'wool', 'cashmere', 'knit', 'acrylic', 'cotton', 'fleece', 'leather', 'suede', 'shearling', 'faux-fur', 'silk', 'satin',
  'velvet', 'linen', 'modal', 'rayon', 'chiffon', 'lace', 'polyester', 'nylon', 'synthetic', 'faux-leather', 'denim', 'canvas',
  'straw', 'plastic', 'metal',
]);
/** Watches, hair clips and jewelry that was saved as an accessory. */
const OTHER_ACCESSORIES: MaterialGroup[] = [
  ...JEWELRY,
  { heading: 'Fabric', materials: ['suede', 'faux-leather', 'canvas', 'cotton', 'satin', 'wool', 'nylon', 'acetate', 'knit'] },
];

const BY_CATEGORY: Record<string, MaterialGroup[]> = { Jewelry: JEWELRY, Shoes: SHOES, Bags: BAGS };
const BY_ACCESSORY: Record<string, MaterialGroup[]> = {
  Belt: BELTS,
  Sunglasses: SUNGLASSES,
  Beanie: SOFT_ACCESSORIES,
  Headband: SOFT_ACCESSORIES,
  Earmuffs: SOFT_ACCESSORIES,
  ...Object.fromEntries(HAT_TYPES.map(type => [type, SOFT_ACCESSORIES])),
  Scarf: SOFT_ACCESSORIES,
  Gloves: SOFT_ACCESSORIES,
  Tie: SOFT_ACCESSORIES,
  Watch: OTHER_ACCESSORIES,
  'Hair Accessory': OTHER_ACCESSORIES,
  Other: OTHER_ACCESSORIES,
};

const LABELS: Partial<Record<WardrobeFabricOption, string>> = {
  metal: 'Metal, not sure which',
  cord: 'Cord or rope',
  gemstone: 'Gems',
  diamond: 'Diamonds',
  crystal: 'Crystals',
  pearl: 'Pearls',
};

const toOptions = (materials: WardrobeFabricOption[]): AutocompleteOption[] =>
  buildOptions(materials).map((option, index) => ({ ...option, label: LABELS[materials[index]] ?? option.label }));

const CLOTH_OPTIONS = toOptions(CLOTHS);
/** Built once, because MUI empties the search field whenever it gets a new list. */
const OPTIONS_BY_GROUPS = new Map(
  [JEWELRY, SHOES, BAGS, BELTS, SUNGLASSES, SOFT_ACCESSORIES, OTHER_ACCESSORIES].map(groups => [
    groups,
    toOptions(groups.flatMap(({ materials }) => materials)),
  ])
);

/** Clothes have none, because their list is long enough to search in. */
export const getMaterialGroups = ({ category, subCategory }: ItemKind): MaterialGroup[] | undefined =>
  category === 'Accessories' ? BY_ACCESSORY[subCategory || 'Other'] : BY_CATEGORY[category];

export function getMaterialOptions(kind: ItemKind): AutocompleteOption[] {
  const groups = getMaterialGroups(kind);
  return (groups && OPTIONS_BY_GROUPS.get(groups)) ?? CLOTH_OPTIONS;
}

/** Whether an item could be made of its guess. A ring that was guessed to be synthetic gets a new guess. */
export function hasSuitableGuess(item: ItemKind & Pick<WardrobeItem, 'likelyFabrics'>): boolean {
  const options = getMaterialOptions(item);
  return item.likelyFabrics?.every(material => options.some(({ value }) => value === material)) ?? false;
}
