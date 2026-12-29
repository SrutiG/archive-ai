import { breaksRule, type StyleRule, type WardrobeItem } from '../../domain';
import { BITTERLY_COLD_BELOW, COLD, hasLayersForCold, isFreezing } from '../../domain/coldWeather';
import { staysComfortable } from '../../domain/comfort';
import { hidesPantsUnderIt } from '../../domain/hemPosition';
import { canBeWornTogether, findMissingParts, hasSameClothes, includesShoes, isRepeat, layersPieceWornAlone } from '../../domain/outfitChecks';
import type { GeneratedOutfit } from '../../services/outfitGenerators';
import type { Expectations } from './testRequests';

export type CheckedOutfit = Pick<GeneratedOutfit, 'items' | 'worn'>;

/** What the checks need to know about the person and what they asked for. */
export interface CheckContext extends Expectations {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  styleRules: StyleRule[];
  disliked: WardrobeItem[][];
}

interface Check<Subject> {
  /** Names the check too, so changing it starts a new row in the comparison with the baseline. */
  problem: string;
  /** The app's own code rules this out, so one case is a bug and not bad luck. */
  mustNeverHappen?: boolean;
  /** Missing when the check applies to every request. */
  appliesTo?: (context: CheckContext) => boolean;
  isBrokenBy: (subject: Subject, context: CheckContext) => boolean;
}

const LAYER_CATEGORIES = ['Tops', 'Dresses', 'Outerwear'];
const ENDS_ABOVE_THE_ANKLE = ['mini', 'mid-thigh', 'knee-length', 'capri', '3/4-length', 'midi', 'tea-length', 'cropped'];
const OUTFITS_EXPECTED = 5;
const MAX_WITH_THE_SAME_COAT = 2;
const MAX_WITH_FEW_LAYERS = 2;
const LAYERED_BELOW = 60;
const HOT_ABOVE = 70;

const isOuterwear = ({ category }: WardrobeItem): boolean => category === 'Outerwear';
const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';
const isSkort = ({ title, description }: WardrobeItem): boolean => /\bskort/i.test(`${title} ${description ?? ''}`);
/** Leggings go under anything. */
const isPants = ({ category, subCategory }: WardrobeItem): boolean =>
  category === 'Bottoms' && subCategory !== 'Skirt' && subCategory !== 'Leggings';
const isLoungePants = (item: WardrobeItem): boolean =>
  isPants(item) && Boolean(item.formalities?.includes('athleisure')) && !item.formalities?.includes('smart-casual');
const isTooDressyForLoungePants = ({ category, subCategory, fabrics }: WardrobeItem): boolean =>
  subCategory === 'Skirt' || subCategory === 'Blazer' || (category === 'Tops' && Boolean(fabrics?.includes('silk')));
const coversLegs = ({ category, subCategory, silhouettes }: WardrobeItem): boolean =>
  (category === 'Bottoms' || category === 'Dresses') &&
  subCategory !== 'Shorts' &&
  !silhouettes?.some(silhouette => ENDS_ABOVE_THE_ANKLE.includes(silhouette));

const isAtMost = (degrees: number) => ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && fahrenheit <= degrees;
const isBelow = (degrees: number) => ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && fahrenheit < degrees;
const isFrozen = ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && isFreezing(fahrenheit);

export const OUTFIT_CHECKS: Check<CheckedOutfit>[] = [
  {
    problem: 'no top, bottom or shoes',
    mustNeverHappen: true,
    isBrokenBy: ({ items }, { wardrobe }) => findMissingParts(items, includesShoes(wardrobe)).length > 0,
  },
  {
    problem: 'two of what is worn once, such as shoes, bags or hats',
    mustNeverHappen: true,
    isBrokenBy: ({ items }) => !canBeWornTogether(items),
  },
  {
    problem: 'layers a piece that they only wear alone',
    mustNeverHappen: true,
    isBrokenBy: ({ items }, { selectedItems }) => layersPieceWornAlone(items) && !layersPieceWornAlone(selectedItems),
  },
  {
    problem: 'pieces that they never wear together',
    mustNeverHappen: true,
    isBrokenBy: ({ items }, { selectedItems, styleRules }) =>
      styleRules.some(rule => breaksRule(items, rule) && !breaksRule(selectedItems, rule)),
  },
  {
    problem: 'leaves out a piece that they asked for',
    mustNeverHappen: true,
    appliesTo: ({ selectedItems }) => selectedItems.length > 0,
    isBrokenBy: ({ items }, { selectedItems }) => !selectedItems.every(({ id }) => items.some(item => item.id === id)),
  },
  {
    problem: 'not comfortable for as long as they asked',
    mustNeverHappen: true,
    appliesTo: ({ comfort }) => comfort !== undefined,
    isBrokenBy: ({ items }, { comfort, selectedItems }) =>
      items.some(item => comfort && !selectedItems.some(({ id }) => id === item.id) && !staysComfortable(item, comfort)),
  },
  {
    problem: 'pants that cannot be seen under a long skirt',
    isBrokenBy: ({ items, worn }) =>
      items.some(isPants) && items.some(item => hidesPantsUnderIt(item) && !worn.some(({ itemId }) => itemId === item.id)),
  },
  { problem: 'a skort over pants', isBrokenBy: ({ items }) => items.some(isPants) && items.some(isSkort) },
  {
    problem: 'joggers or lounge pants with a skirt, a blazer or silk',
    // Under a long skirt they are there for warmth
    appliesTo: context => !isFrozen(context),
    isBrokenBy: ({ items }) => items.some(isLoungePants) && items.some(isTooDressyForLoungePants),
  },
  {
    problem: 'two pairs of pants when it is not freezing',
    appliesTo: context => !isFrozen(context),
    isBrokenBy: ({ items }) => items.filter(isPants).length > 1,
  },
  {
    problem: 'a sheer top without another top',
    isBrokenBy: ({ items }) => {
      const tops = items.filter(isTop);
      return tops.length === 1 && tops[0].sheerness === 'sheer' && tops[0].layering !== 'alone';
    },
  },
  {
    problem: 'the same clothes as an outfit they disliked',
    isBrokenBy: ({ items }, { disliked }) => disliked.some(earlier => hasSameClothes(items, earlier)),
  },
  { problem: 'no outerwear at 50°F or below', appliesTo: isAtMost(COLD), isBrokenBy: ({ items }) => !items.some(isOuterwear) },
  {
    problem: 'no warm coat at 32°F or below',
    appliesTo: isFrozen,
    isBrokenBy: ({ items }) => !items.some(item => isOuterwear(item) && item.warmth === 'warm'),
  },
  {
    problem: 'too few layers for freezing weather',
    appliesTo: isFrozen,
    isBrokenBy: ({ items }, { fahrenheit }) => fahrenheit !== undefined && !hasLayersForCold(items, fahrenheit),
  },
  {
    problem: 'a warm sweater or coat above 70°F',
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined && fahrenheit > HOT_ABOVE,
    isBrokenBy: ({ items }) => items.some(item => LAYER_CATEGORIES.includes(item.category) && item.warmth === 'warm'),
  },
  { problem: 'bare legs in the rain', appliesTo: ({ mayRain }) => mayRain === true, isBrokenBy: ({ items }) => !items.some(coversLegs) },
];

interface CheckedSet {
  outfits: CheckedOutfit[];
  /** The temperature that the outfits are for, as the AI understood the request. */
  fahrenheit: number | null;
}

export const SET_CHECKS: Check<CheckedSet>[] = [
  { problem: 'fewer than five outfits', isBrokenBy: ({ outfits }) => outfits.length < OUTFITS_EXPECTED },
  {
    problem: 'dressed for another temperature',
    // A degree of difference comes from converting °C
    isBrokenBy: ({ fahrenheit }, { fahrenheit: asked }) =>
      asked === undefined ? fahrenheit !== null : fahrenheit === null || Math.abs(fahrenheit - asked) > 1,
  },
  {
    problem: 'two outfits that are nearly the same',
    isBrokenBy: ({ outfits }, { selectedItems }) =>
      outfits.some(({ items }, index) => outfits.slice(0, index).some(earlier => isRepeat(items, earlier.items, selectedItems))),
  },
  {
    problem: 'the same coat or jacket in three outfits or more',
    // Few people own two raincoats, or two coats for bitter cold
    appliesTo: ({ wardrobe, mayRain, fahrenheit = LAYERED_BELOW }) =>
      wardrobe.filter(isOuterwear).length > MAX_WITH_THE_SAME_COAT && !mayRain && fahrenheit >= BITTERLY_COLD_BELOW,
    isBrokenBy: ({ outfits }, { wardrobe, selectedItems }) =>
      wardrobe
        .filter(item => isOuterwear(item) && !selectedItems.includes(item))
        .some(({ id }) => outfits.filter(({ items }) => items.some(item => item.id === id)).length > MAX_WITH_THE_SAME_COAT),
  },
  {
    problem: 'three outfits or more without layers below 60°F',
    appliesTo: isBelow(LAYERED_BELOW),
    isBrokenBy: ({ outfits }, context) => {
      // Two under the coat, or two in all when it is too mild for a coat
      const layersWanted = isAtMost(COLD)(context) ? 3 : 2;
      const layersOf = ({ items }: CheckedOutfit) => items.filter(({ category }) => LAYER_CATEGORIES.includes(category)).length;
      return outfits.filter(outfit => layersOf(outfit) < layersWanted).length > MAX_WITH_FEW_LAYERS;
    },
  },
  {
    problem: 'no piece worn in a new way in a bold or surprise set',
    appliesTo: ({ boldness }) => boldness === 'bold' || boldness === 'surprise',
    isBrokenBy: ({ outfits }) => outfits.every(({ worn }) => worn.length === 0),
  },
  {
    problem: 'a piece worn in a new way in a safe set',
    appliesTo: ({ boldness }) => boldness === 'safe',
    isBrokenBy: ({ outfits }) => outfits.some(({ worn }) => worn.length > 0),
  },
];

/** Problems that need no judgment, for each outfit in one answer. */
export const findProblems = (outfits: CheckedOutfit[], context: CheckContext): string[][] =>
  outfits.map(outfit => findBroken(OUTFIT_CHECKS, outfit, context));

export const findSetProblems = (set: CheckedSet, context: CheckContext): string[] => findBroken(SET_CHECKS, set, context);

const applies = <Subject>({ appliesTo }: Check<Subject>, context: CheckContext): boolean => appliesTo?.(context) ?? true;

const findBroken = <Subject>(checks: Check<Subject>[], subject: Subject, context: CheckContext): string[] =>
  checks.filter(check => applies(check, context) && check.isBrokenBy(subject, context)).map(({ problem }) => problem);

/** How often a check applied, and how often it failed. Outfits for some checks, whole sets for others. */
export interface CheckCount {
  problem: string;
  mustNeverHappen: boolean;
  checked: number;
  failed: number;
}

export function countProblems(answers: Array<{ set: CheckedSet; context: CheckContext }>): CheckCount[] {
  const outfits = answers.flatMap(({ set, context }) => set.outfits.map(subject => ({ subject, context })));
  const sets = answers.map(({ set, context }) => ({ subject: set, context }));
  return [...OUTFIT_CHECKS.map(check => count(check, outfits)), ...SET_CHECKS.map(check => count(check, sets))];
}

function count<Subject>(check: Check<Subject>, cases: Array<{ subject: Subject; context: CheckContext }>): CheckCount {
  const checked = cases.filter(({ context }) => applies(check, context));
  return {
    problem: check.problem,
    mustNeverHappen: check.mustNeverHappen ?? false,
    checked: checked.length,
    failed: checked.filter(({ subject, context }) => check.isBrokenBy(subject, context)).length,
  };
}
