import { HAT_TYPES } from './hats';
import type { WornPiece } from './outfit';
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
  items.filter(isLayer).length >= layersNeeded(fahrenheit);

/** Adding these up tells a warm outfit from one with as many thin layers. A layer that nobody described counts as medium. */
const WARMTH_POINTS = { lightweight: 1, medium: 2, warm: 3 };
const pointsOf = ({ warmth }: WardrobeItem): number => WARMTH_POINTS[warmth ?? 'medium'];

export interface WarmthNeeded {
  /** For all layers on the upper body together, the coat included. */
  points: number;
  needsCoat: boolean;
}

/** The coldest first. From what one person called too cold: two hoodies at 38°F, and no coat at 45°F. */
const WARMTH_NEEDED: Array<WarmthNeeded & { upTo: number }> = [
  { upTo: FREEZING, points: 7, needsCoat: true },
  { upTo: 40, points: 6, needsCoat: true },
  { upTo: 45, points: 5, needsCoat: true },
  { upTo: COLD, points: 5, needsCoat: false },
  { upTo: 55, points: 3, needsCoat: false },
];
/** Below this, bare arms need warm layers over them. */
const LONG_SLEEVES_BELOW = 65;
const POINTS_WITHOUT_LONG_SLEEVES = 3;

const isLayer = ({ category }: WardrobeItem): boolean => LAYER_CATEGORIES.includes(category);

/** A hoodie, blazer or vest is filed under outerwear too, but goes under a coat. */
const isCoat = ({ category, subCategory, title }: WardrobeItem): boolean =>
  category === 'Outerwear' && subCategory !== 'Blazer' && !/hoodie|sweatshirt|\bvest\b/i.test(title);

const ARMS_OUT_OF_THE_SLEEVES = /\barms? out\b|under your arms|overskirt|\bcape\b|sleeves?\b.{0,40}\b(at|around|across|behind)\b/i;

/** Whether a piece is tied on or worn in another way that leaves the arms bare, so that it hardly warms. */
export const isWornOffTheArms = ({ id }: WardrobeItem, worn: WornPiece[]): boolean =>
  worn.some(({ itemId, how }) => itemId === id && ARMS_OUT_OF_THE_SLEEVES.test(how));

/** What an outfit from this wardrobe needs. Undefined when it is mild, or when the wardrobe has no layers to meet it with. */
export function findWarmthNeeded(wardrobe: WardrobeItem[], fahrenheit: number): WarmthNeeded | undefined {
  const needed = WARMTH_NEEDED.find(({ upTo }) => fahrenheit <= upTo);
  if (!needed) return undefined;
  const warmest = (pieces: WardrobeItem[]): number => Math.max(0, ...pieces.map(pointsOf));
  const coats = wardrobe.filter(isCoat);
  // With a thin top under them, which nearly everyone owns
  const canBeMet = warmest(coats) + warmest(wardrobe.filter(item => isLayer(item) && !isCoat(item))) + 1 >= needed.points;
  return canBeMet ? { points: needed.points, needsCoat: needed.needsCoat } : undefined;
}

/** Whether the layers are warm enough together. True when the wardrobe has nothing warmer. */
export function isWarmEnough({ items, worn }: { items: WardrobeItem[]; worn: WornPiece[] }, fahrenheit: number, wardrobe: WardrobeItem[]): boolean {
  const layers = items.filter(item => isLayer(item) && !isWornOffTheArms(item, worn));
  const points = layers.reduce((sum, layer) => sum + pointsOf(layer), 0);
  const needed = findWarmthNeeded(wardrobe, fahrenheit);
  if (needed) return points >= needed.points && (!needed.needsCoat || layers.some(isCoat));
  // A piece that nobody described may have them
  const hasLongSleeves = layers.some(({ silhouettes }) => !silhouettes || silhouettes.includes('long-sleeve'));
  return fahrenheit >= LONG_SLEEVES_BELOW || fahrenheit <= COLD || hasLongSleeves || points >= POINTS_WITHOUT_LONG_SLEEVES;
}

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
