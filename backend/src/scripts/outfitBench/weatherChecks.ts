import { isFreezing } from '../../domain/coldWeather';
import type { WardrobeItem, WornPiece } from '../../domain';
import type { Check, CheckContext, CheckedOutfit } from './checks';

const SLEEVES_ON_THE_ARMS_BELOW = 85;
const ANY_LONG_SLEEVES_BELOW = 95;
const LAYERED_BELOW = 60;
const COLD = 50;
const TOO_COLD_FOR_A_SHELL = 40;

const LAYER_CATEGORIES = ['Tops', 'Dresses', 'Outerwear'];
const ARMS_OUT_OF_THE_SLEEVES = /\barms? out\b|under your arms|overskirt|\bcape\b|sleeves?\b.{0,40}\b(at|around|across|behind)\b/i;

const isOuterwear = ({ category }: WardrobeItem): boolean => category === 'Outerwear';
const isLayer = ({ category }: WardrobeItem): boolean => LAYER_CATEGORIES.includes(category);
const hasLongSleeves = (item: WardrobeItem): boolean => isLayer(item) && Boolean(item.silhouettes?.includes('long-sleeve'));

/** A shirt or cardigan may be open under a closed coat. */
const COAT_WORN_OPEN = /\b(wear|leave|keep)\b[^.]*\b(coat|jacket|puffer|trench|sherpa)\b[^.]*\bopen\b(?! (neck|collar))/i;
/** How people write it in the notes on a piece. */
const NOT_FOR_RAIN = /\bnot (good )?for (the )?rain\b/i;
const KEEPS_RAIN_OUT = /\brain (jacket|coat)\b|raincoat|waterproof|good for (the )?rain\b/i;

const keepsRainOut = (item: WardrobeItem): boolean => isOuterwear(item) && KEEPS_RAIN_OUT.test(`${item.title} ${item.description}`);

const isWornOffTheArms = ({ id }: WardrobeItem, worn: WornPiece[]): boolean =>
  worn.some(({ itemId, how }) => itemId === id && ARMS_OUT_OF_THE_SLEEVES.test(how));

const isAtLeast = (degrees: number) => ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && fahrenheit >= degrees;
const isBelow = (degrees: number) => ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && fahrenheit < degrees;

/** The pieces that say something about the stylist: not the ones that the person picked, or a jacket for the rain. */
const chosenByTheStylist = ({ items }: CheckedOutfit, { selectedItems, mayRain }: CheckContext): WardrobeItem[] =>
  items.filter(item => !selectedItems.some(({ id }) => id === item.id) && !(mayRain && isOuterwear(item)));

/** A person's own limits for the heat and the cold. The app does not follow all of them yet, so they may fail. */
export const WEATHER_CHECKS: Check<CheckedOutfit>[] = [
  {
    problem: 'long sleeves on the arms at 85°F or above',
    appliesTo: isAtLeast(SLEEVES_ON_THE_ARMS_BELOW),
    isBrokenBy: (outfit, context) =>
      chosenByTheStylist(outfit, context).some(item => hasLongSleeves(item) && !isWornOffTheArms(item, outfit.worn)),
  },
  {
    problem: 'a piece with long sleeves at 95°F or above, however it is worn',
    appliesTo: isAtLeast(ANY_LONG_SLEEVES_BELOW),
    isBrokenBy: (outfit, context) => chosenByTheStylist(outfit, context).some(hasLongSleeves),
  },
  {
    problem: 'fewer than two layers below 60°F',
    appliesTo: isBelow(LAYERED_BELOW),
    isBrokenBy: ({ items }) => items.filter(isLayer).length < 2,
  },
  {
    problem: 'fewer than three layers, and nothing warm under the coat, at 50°F or below',
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined && fahrenheit <= COLD,
    isBrokenBy: ({ items }) =>
      items.filter(isLayer).length < 3 && !items.some(item => isLayer(item) && !isOuterwear(item) && item.warmth === 'warm'),
  },
  {
    problem: 'only a thin jacket over fewer than three layers at 40°F or below',
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined && fahrenheit <= TOO_COLD_FOR_A_SHELL,
    // A rain jacket keeps the wind out, not the cold
    isBrokenBy: ({ items }) => {
      const jackets = items.filter(isOuterwear);
      return jackets.length > 0 && jackets.every(({ warmth }) => warmth === 'lightweight') && items.filter(isLayer).length < 4;
    },
  },
  {
    problem: 'fewer than two layers that are more than thin at 32°F or below',
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined && isFreezing(fahrenheit),
    isBrokenBy: ({ items }) => items.filter(item => isLayer(item) && item.warmth !== 'lightweight').length < 2,
  },
  {
    problem: 'a tip to wear the coat open at 32°F or below',
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined && isFreezing(fahrenheit),
    isBrokenBy: ({ tips }) => tips.some(tip => COAT_WORN_OPEN.test(tip)),
  },
  {
    problem: 'a layer that is not for rain, with no rain jacket over it',
    appliesTo: ({ mayRain }) => Boolean(mayRain),
    isBrokenBy: ({ items }) => !items.some(keepsRainOut) && items.some(item => isLayer(item) && NOT_FOR_RAIN.test(item.description ?? '')),
  },
];
