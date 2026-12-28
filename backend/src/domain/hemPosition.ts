import type { WardrobeItem } from './wardrobeItem';

/** Heights on the body, as shares of the person's whole height. Rough averages for adults. */
const SHOULDER = 0.85;
const WAIST = 0.61;
const CROTCH = 0.47;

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

const isLegwear = ({ category, subCategory }: WardrobeItem): boolean => category === 'Bottoms' && subCategory !== 'Skirt';

/**
 * Where a piece ends on a person of this height, such as "just below the knees", because the same skirt covers
 * more of a short person. Undefined when the item does not say how long it is.
 */
export function hemPosition(item: WardrobeItem, heightInInches: number): string | undefined {
  const inches = inchesLong(item);
  if (inches === undefined) {
    return undefined;
  }
  const hem = startOf(item) - inches / heightInInches;
  return PLACES.find(([lowest]) => hem >= lowest)?.[1] ?? 'at the top of the shoes';
}

function startOf(item: WardrobeItem): number {
  if (isLegwear(item)) {
    return CROTCH;
  }
  return item.category === 'Bottoms' ? WAIST : SHOULDER;
}

function inchesLong(item: WardrobeItem): number | undefined {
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
