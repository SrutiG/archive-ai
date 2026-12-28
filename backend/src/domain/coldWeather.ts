import { HAT_TYPES } from './hats';
import type { WardrobeItem } from './wardrobeItem';

/** In °F. The stylist's instructions name the same temperatures. */
const FREEZING = 32;
const BITTERLY_COLD_BELOW = 10;

const LAYER_CATEGORIES = ['Tops', 'Dresses', 'Outerwear'];

/** Layers on the upper body, the coat included. */
function layersNeeded(fahrenheit: number): number {
  if (fahrenheit < BITTERLY_COLD_BELOW) return 4;
  return fahrenheit <= FREEZING ? 3 : 0;
}

/** Whether an outfit has enough layers on the upper body for freezing weather. Says nothing about milder days. */
export const hasLayersForCold = (items: WardrobeItem[], fahrenheit: number): boolean =>
  items.filter(({ category }) => LAYER_CATEGORIES.includes(category)).length >= layersNeeded(fahrenheit);

/** What bitter cold calls for, and which items count as it. */
const COLD_ESSENTIALS: Array<{ name: string; category: string; subCategories?: string[] }> = [
  { name: 'warm coat', category: 'Outerwear' },
  { name: 'warm sweater', category: 'Tops' },
  { name: 'warm boots', category: 'Shoes', subCategories: ['Boots'] },
  { name: 'insulated gloves', category: 'Accessories', subCategories: ['Gloves'] },
  { name: 'warm scarf', category: 'Accessories', subCategories: ['Scarf'] },
  { name: 'warm hat', category: 'Accessories', subCategories: [...HAT_TYPES, 'Beanie', 'Headband', 'Earmuffs'] },
];
const THERMAL_LEGGINGS = 'thermal leggings for under your pants';

/** An item without a warmth counts as warm, so that the user is not told they lack something they own. */
const mayBeWarm = ({ warmth }: WardrobeItem): boolean => !warmth || warmth === 'warm';

/** What a wardrobe lacks for bitter cold. Empty in any other weather. */
export function findColdGaps(wardrobe: WardrobeItem[], fahrenheit: number): string[] {
  if (fahrenheit >= BITTERLY_COLD_BELOW) return [];
  const warmItems = wardrobe.filter(mayBeWarm);
  const missing = COLD_ESSENTIALS.filter(
    ({ category, subCategories }) =>
      !warmItems.some(item => item.category === category && (!subCategories || subCategories.includes(item.subCategory ?? '')))
  ).map(({ name }) => name);
  // Saved as bottoms or as accessories, depending on who added them
  const hasThermalLeggings = warmItems.some(({ subCategory }) => subCategory === 'Leggings' || subCategory === 'Tights');
  return hasThermalLeggings ? missing : [...missing, THERMAL_LEGGINGS];
}
