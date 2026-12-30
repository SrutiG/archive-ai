import type { BodyInPicture } from './bodyInPicture';
import type { WardrobeItem } from './wardrobeItem';

/** Heights on the body, as shares of the person's whole height. Rough averages for adults. */
const SHOULDER = 0.85;
const WAIST = 0.61;
const CROTCH = 0.47;
/** An inseam stops at the ankle, not at the floor. */
const ANKLE = 0.02;

/** Shops cut clothes for about this height, so a "midi" ends at mid-calf on someone this tall. */
const HEIGHT_CLOTHES_ARE_CUT_FOR = 68;

/** Where each length ends on that person, as a share of their height. The first one that an item has counts. */
const HEMS: [string, number][] = [
  ['mini', 0.38],
  ['mid-thigh', 0.38],
  ['knee-length', 0.28],
  ['capri', 0.19],
  ['3/4-length', 0.16],
  ['midi', 0.16],
  ['tea-length', 0.15],
  ['7/8-length', 0.1],
  ['ankle-length', 0.055],
  ['maxi', 0.055],
  ['floor-length', 0.02],
  ['full-length', 0.02],
];
const HEM_OF_LONG_COAT = 0.16;
const HEM_OF_CROPPED_PANTS = 0.11;

/** These end near the waist or hips on everyone, so height hardly changes them. */
const SHORT_LENGTHS = ['cropped', 'waist-length', 'hip-length'];

/** Earrings can be "long" too. */
const CATEGORIES_WITH_A_HEM = ['Tops', 'Bottoms', 'Dresses', 'Outerwear'];

/** A saved length that is further off than this contradicts the item's own words, and is more likely wrong. */
const MAX_INCHES_FROM_WORDS = 6;

/** The lowest share of the person's height that each place starts at, from the top down. */
const PLACES: [number, string][] = [
  [0.42, 'at the top of the thighs'],
  [0.335, 'at mid-thigh'],
  [0.305, 'just above the knees'],
  [0.255, 'at the knees'],
  [0.215, 'just below the knees'],
  [0.18, 'at the top of the calves, a little below the knees'],
  [0.125, 'at mid-calf'],
  [0.075, 'at the lower calf, clearly above the ankles'],
  [0.035, 'at the ankles'],
];

export const isLegwear = ({ category, subCategory }: WardrobeItem): boolean => category === 'Bottoms' && subCategory !== 'Skirt';

/**
 * Where a piece ends on a person of this height, such as "just below the knees", because the same skirt covers
 * more of a short person. Undefined when the item does not say how long it is, or the person how tall.
 */
export function hemPosition(item: WardrobeItem, body: BodyInPicture): string | undefined {
  const hem = hemHeight(item, body);
  return hem === undefined ? undefined : (PLACES.find(([lowest]) => hem >= lowest)?.[1] ?? 'at the top of the shoes');
}

/** Whether a top hangs down over the hips and the crotch of this person when it is not tucked in. */
export function isLongTop(item: WardrobeItem, body: BodyInPicture): boolean {
  const hem = hemHeight(item, body);
  return item.category === 'Tops' && hem !== undefined && hem < CROTCH;
}

/** Where a piece ends, as a share of the person's height. */
function hemHeight(item: WardrobeItem, { heightInInches, inseamInInches }: BodyInPicture): number | undefined {
  const inches = inchesLong(item);
  if (inches === undefined || !heightInInches) {
    return undefined;
  }
  const hasOwnInseam = inseamInInches && isLegwear(item);
  const start = hasOwnInseam ? inseamInInches / heightInInches + ANKLE : startOf(item);
  return start - inches / heightInInches;
}

function startOf(item: WardrobeItem): number {
  if (isLegwear(item)) {
    return CROTCH;
  }
  return item.category === 'Bottoms' ? WAIST : SHOULDER;
}

function inchesLong(item: WardrobeItem): number | undefined {
  if (!CATEGORIES_WITH_A_HEM.includes(item.category)) {
    return undefined;
  }
  const hem = hemInWords(item);
  if (hem === undefined && (item.silhouettes ?? []).some(silhouette => SHORT_LENGTHS.includes(silhouette))) {
    return undefined;
  }
  const measured = isLegwear(item) ? item.measurements?.inseam : item.measurements?.length;
  if (hem === undefined) {
    return measured || undefined;
  }
  const inWords = (startOf(item) - hem) * HEIGHT_CLOTHES_ARE_CUT_FOR;
  return measured && Math.abs(measured - inWords) <= MAX_INCHES_FROM_WORDS ? measured : inWords;
}

function hemInWords(item: WardrobeItem): number | undefined {
  const silhouettes: string[] = item.silhouettes ?? [];
  if (item.category === 'Bottoms' && silhouettes.includes('cropped')) {
    return isLegwear(item) ? HEM_OF_CROPPED_PANTS : undefined;
  }
  const known = HEMS.find(([length]) => silhouettes.includes(length));
  return known?.[1] ?? (silhouettes.includes('long') ? HEM_OF_LONG_COAT : undefined);
}

/** A cropped top ends at or above the waistband, so there is nothing to tuck in. */
export const isTooShortToTuck = ({ category, silhouettes }: WardrobeItem): boolean =>
  category === 'Tops' && (silhouettes ?? []).includes('cropped');

const LENGTHS_OVER_THE_ANKLES = ['ankle-length', 'maxi', 'floor-length', 'full-length'];

/** Pants under a skirt this long cannot be seen, unless it is see-through. */
export const hidesPantsUnderIt = ({ subCategory, silhouettes, sheerness }: WardrobeItem): boolean =>
  subCategory === 'Skirt' &&
  sheerness !== 'sheer' &&
  sheerness !== 'semi-sheer' &&
  (silhouettes ?? []).some(silhouette => LENGTHS_OVER_THE_ANKLES.includes(silhouette));
