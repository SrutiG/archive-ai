import { HAT_TYPES } from './hats';
import type { WardrobeItem } from './wardrobeItem';

/** In °F. The stylist's instructions name the same temperatures. */
export const COLD = 50;
const FREEZING = 32;
export const BITTERLY_COLD_BELOW = 10;

const LAYER_CATEGORIES = ['Tops', 'Dresses', 'Outerwear'];

export const isFreezing = (fahrenheit: number): boolean => fahrenheit <= FREEZING;

/** Layers on the upper body, the coat included. */
function layersNeeded(fahrenheit: number): number {
  if (fahrenheit < BITTERLY_COLD_BELOW) return 4;
  return isFreezing(fahrenheit) ? 3 : 0;
}

/** Whether an outfit has enough layers on the upper body for freezing weather. Says nothing about milder days. */
export const hasLayersForCold = (items: WardrobeItem[], fahrenheit: number): boolean =>
  items.filter(({ category }) => LAYER_CATEGORIES.includes(category)).length >= layersNeeded(fahrenheit);

interface ColdEssential {
  name: string;
  /** Whether an item counts as one. */
  isMetBy: (item: WardrobeItem) => boolean;
}

/** An item without a warmth counts as warm, so that the user is not told they lack something they own. */
const mayBeWarm = ({ warmth }: WardrobeItem): boolean => !warmth || warmth === 'warm';

const isAtLeastMedium = (warmth: WardrobeItem['warmth']): boolean => warmth === 'medium' || warmth === 'warm';

const isAccessory = (item: WardrobeItem, types: string[]): boolean =>
  item.category === 'Accessories' && types.includes(item.subCategory ?? '');

/** A hoodie or a fleece does the same, so it counts too. */
const WARM_LAYER: ColdEssential = {
  name: 'warm sweater',
  isMetBy: ({ category, subCategory, warmth }) =>
    category === 'Outerwear' || subCategory === 'Sweaters' ? warmth !== 'lightweight' : category === 'Tops' && isAtLeastMedium(warmth),
};
const WARM_COAT: ColdEssential = { name: 'warm coat', isMetBy: item => item.category === 'Outerwear' && mayBeWarm(item) };
/** The most important first. */
const FOR_BITTER_COLD: ColdEssential[] = [
  { name: 'warm boots', isMetBy: item => item.subCategory === 'Boots' && mayBeWarm(item) },
  { name: 'insulated gloves', isMetBy: item => isAccessory(item, ['Gloves']) && mayBeWarm(item) },
  // Most tights and leggings are thin, so only one marked warm counts
  {
    name: 'thermal leggings for under your pants',
    isMetBy: ({ subCategory, warmth }) => (subCategory === 'Leggings' || subCategory === 'Tights') && warmth === 'warm',
  },
  { name: 'warm hat', isMetBy: item => isAccessory(item, [...HAT_TYPES, 'Beanie', 'Headband', 'Earmuffs']) && mayBeWarm(item) },
  { name: 'warm scarf', isMetBy: item => isAccessory(item, ['Scarf']) && mayBeWarm(item) },
];

function essentialsFor(fahrenheit: number): ColdEssential[] {
  if (fahrenheit < BITTERLY_COLD_BELOW) return [WARM_COAT, WARM_LAYER, ...FOR_BITTER_COLD];
  if (isFreezing(fahrenheit)) return [WARM_COAT, WARM_LAYER];
  return fahrenheit <= COLD ? [WARM_LAYER] : [];
}

/** What a wardrobe lacks for the cold, the most important first. Empty in mild weather. */
export const findColdGaps = (wardrobe: WardrobeItem[], fahrenheit: number): string[] =>
  essentialsFor(fahrenheit).filter(({ isMetBy }) => !wardrobe.some(isMetBy)).map(({ name }) => name);
