import { breaksRule, type StyleRule, type WardrobeItem } from '../../domain';
import { BITTERLY_COLD_BELOW, COLD, hasLayersForCold, isFreezing } from '../../domain/coldWeather';
import { staysComfortable } from '../../domain/comfort';
import { hasExtraLayer, isLongPants, isVeryHot, suitsHeat } from '../../domain/hotWeather';
import type { HairDetails } from '../../domain/hair';
import { HAT_TYPES } from '../../domain/hats';
import { hidesPantsUnderIt } from '../../domain/hemPosition';
import { canBeWornTogether, findMissingParts, hasSameClothes, includesShoes, isPants, isRepeat, layersPieceWornAlone, layersSkortOverPants } from '../../domain/outfitChecks';
import type { GeneratedOutfit } from '../../services/outfitGenerators';
import { canBeWornLike, isAsBoldAs } from '../../services/outfitGenerators/waysToWear';
import type { Boldness, Expectations } from './testRequests';
import { PERSONAL_CHECK, type PersonalCheck } from './personalChecks';
import { STYLING_CHECKS } from './stylingChecks';
import { WEATHER_CHECKS } from './weatherChecks';

export type CheckedOutfit = Pick<GeneratedOutfit, 'items' | 'worn' | 'tips' | 'hairTip'>;

/** What the checks need to know about the person and what they asked for. */
export interface CheckContext extends Expectations {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  styleRules: StyleRule[];
  disliked: WardrobeItem[][];
  hair?: HairDetails;
  prompt?: string;
  personalChecks?: PersonalCheck[];
}

export interface Check<Subject> {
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
const MILD = 60;
const HOT_ABOVE = 70;
const MAX_IN_LONG_PANTS = 2;

const coversHair = ({ subCategory }: WardrobeItem): boolean =>
  subCategory === 'Beanie' || HAT_TYPES.some(hat => hat === subCategory);
const goesAroundTheNeck = ({ title, subCategory }: WardrobeItem): boolean => subCategory === 'Scarf' || /turtleneck|mock.neck/i.test(title);
const saysHowHairIs = ({ hair }: CheckContext) => hair !== undefined;
const STYLE_THAT_NEEDS_A_BARE_HEAD = /\b(high (bun|puff|ponytail)|crown|top ?knot|half[- ]up|claw)\b/i;
const LEAVES_THE_BACK_LOOSE = /^(pushed back|deep side part|one side pinned|both sides twisted|half up)/i;
const NEEDS_HEAT_OR_SLEEK_HAIR = /\b(blow-?dr\w+|flat ?iron|curling|straighten\w*|sleek|slick\w*)\b/i;

const isOuterwear = ({ category }: WardrobeItem): boolean => category === 'Outerwear';
const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';
const isLoungePants = (item: WardrobeItem): boolean =>
  isPants(item) && Boolean(item.formalities?.includes('athleisure')) && !item.formalities?.includes('smart-casual');
const isTooDressyForLoungePants = ({ category, subCategory, fabrics }: WardrobeItem): boolean =>
  subCategory === 'Skirt' || subCategory === 'Blazer' || (category === 'Tops' && Boolean(fabrics?.includes('silk')));
const coversLegs = ({ category, subCategory, silhouettes }: WardrobeItem): boolean =>
  (category === 'Bottoms' || category === 'Dresses') &&
  subCategory !== 'Shorts' &&
  !silhouettes?.some(silhouette => ENDS_ABOVE_THE_ANKLE.includes(silhouette));

/** Hoodies are saved as warm outerwear, but do not replace a coat when it freezes. */
const isWinterCoat = (item: WardrobeItem): boolean => isOuterwear(item) && item.warmth === 'warm' && !/\bhoodie\b/i.test(item.title);

const isAtMost = (degrees: number) => ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && fahrenheit <= degrees;
const isInGreatHeat = ({ fahrenheit }: CheckContext) => fahrenheit !== undefined && isVeryHot(fahrenheit);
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
  {
    problem: 'a skort over pants',
    mustNeverHappen: true,
    isBrokenBy: ({ items }, { selectedItems }) => layersSkortOverPants(items) && !layersSkortOverPants(selectedItems),
  },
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
    isBrokenBy: ({ items }) => !items.some(isWinterCoat),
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
  {
    problem: 'a piece that is too warm for hot weather',
    // Nobody can be dressed for the heat in a wardrobe without light clothes, but the tested ones have them
    mustNeverHappen: true,
    appliesTo: ({ fahrenheit }) => fahrenheit !== undefined,
    isBrokenBy: ({ items }, { fahrenheit, selectedItems }) =>
      items.some(item => fahrenheit !== undefined && !selectedItems.some(({ id }) => id === item.id) && !suitsHeat(item, fahrenheit)),
  },
  {
    problem: 'more than one layer at 90°F or above',
    mustNeverHappen: true,
    appliesTo: isInGreatHeat,
    isBrokenBy: ({ items }, { selectedItems }) => hasExtraLayer(items, selectedItems),
  },
  { problem: 'bare legs in the rain', appliesTo: ({ mayRain }) => mayRain === true, isBrokenBy: ({ items }) => !items.some(coversLegs) },
  {
    problem: 'a surprise without an idea that is one',
    appliesTo: ({ boldness }) => boldness === 'surprise',
    isBrokenBy: outfit => !isAsBoldAs('surprise', outfit),
  },
  {
    problem: 'an idea that the piece is not made for',
    isBrokenBy: ({ items, worn }) =>
      worn.some(({ itemId, how }) => items.some(item => item.id === itemId && !canBeWornLike({ how, item }))),
  },
  { problem: 'no hair tip', appliesTo: saysHowHairIs, isBrokenBy: ({ hairTip }) => !hairTip },
  {
    problem: 'a hairstyle that does not fit under the hat',
    appliesTo: saysHowHairIs,
    isBrokenBy: ({ items, hairTip = '' }) => items.some(coversHair) && STYLE_THAT_NEEDS_A_BARE_HEAD.test(hairTip),
  },
  {
    problem: 'loose hair under a scarf or a high neck',
    appliesTo: saysHowHairIs,
    isBrokenBy: ({ items, worn, hairTip = '' }) =>
      LEAVES_THE_BACK_LOOSE.test(hairTip) && items.some(item => goesAroundTheNeck(item) && !worn.some(({ itemId }) => itemId === item.id)),
  },
  {
    problem: 'a hairstyle that needs heat or sleek hair',
    appliesTo: saysHowHairIs,
    isBrokenBy: ({ hairTip = '' }) => NEEDS_HEAT_OR_SLEEK_HAIR.test(hairTip),
  },
  ...WEATHER_CHECKS,
  ...STYLING_CHECKS,
  PERSONAL_CHECK,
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
    appliesTo: ({ wardrobe, mayRain, fahrenheit = MILD }) =>
      wardrobe.filter(isOuterwear).length > MAX_WITH_THE_SAME_COAT && !mayRain && fahrenheit >= BITTERLY_COLD_BELOW,
    isBrokenBy: ({ outfits }, { wardrobe, selectedItems }) =>
      wardrobe
        .filter(item => isOuterwear(item) && !selectedItems.includes(item))
        .some(({ id }) => outfits.filter(({ items }) => items.some(item => item.id === id)).length > MAX_WITH_THE_SAME_COAT),
  },
  {
    problem: 'three outfits or more in long pants at 90°F or above',
    appliesTo: isInGreatHeat,
    isBrokenBy: ({ outfits }) => outfits.filter(({ items }) => items.some(isLongPants)).length > MAX_IN_LONG_PANTS,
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
  return [
    ...OUTFIT_CHECKS.map(check => count(check, outfits)),
    ...SET_CHECKS.map(check => count(check, sets)),
    ...BOLDNESS_LEVELS.map(boldness => count(anyProblemWhen(boldness), outfits)),
  ];
}

const BOLDNESS_LEVELS: Boldness[] = ['safe', 'balanced', 'bold', 'surprise'];

/** Without a count for each level, one that got worse hides behind three that did not. */
const anyProblemWhen = (boldness: Boldness): Check<CheckedOutfit> => ({
  problem: `any problem with an outfit, when asked for ${boldness}`,
  appliesTo: context => context.boldness === boldness,
  isBrokenBy: (outfit, context) => findBroken(OUTFIT_CHECKS, outfit, context).length > 0,
});

function count<Subject>(check: Check<Subject>, cases: Array<{ subject: Subject; context: CheckContext }>): CheckCount {
  const checked = cases.filter(({ context }) => applies(check, context));
  return {
    problem: check.problem,
    mustNeverHappen: check.mustNeverHappen ?? false,
    checked: checked.length,
    failed: checked.filter(({ subject, context }) => check.isBrokenBy(subject, context)).length,
  };
}
