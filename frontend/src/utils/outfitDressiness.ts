import type { WardrobeFormalityOption } from '../App';
import { findFormality } from './outfitPlan';
import { ownedItems, type OutfitWithPieces } from './outfitPieces';

/** From the least to the most dressy. An outfit is in the first one that its score is below. */
const LEVELS = [
  { name: 'Casual', formality: 'Casual', below: 1.6 },
  { name: 'Dressy casual', formality: 'Dressy casual', below: 2.2 },
  // Most of these are for a night out, not for a wedding, so this is not called formal
  { name: 'Dressed up', formality: 'Formal', below: Infinity },
];

/** For outfits of which no piece says how dressy it is. */
const UNKNOWN = 'Other';

export const DRESSINESS_ORDER = [...LEVELS.map(({ name }) => name), UNKNOWN];

const SCORES: Partial<Record<WardrobeFormalityOption, number>> = {
  athleisure: 0,
  casual: 1,
  'smart-casual': 2,
  'business-casual': 2.5,
  'business-formal': 3,
  evening: 3,
  formal: 3.5,
};

/** A bag or a ring goes with anything, so it says little about the outfit. */
const COUNTS = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes'];

const average = (scores: number[]): number => scores.reduce((sum, score) => sum + score, 0) / scores.length;

/** What the user asked for, or else what the clothes look like on average. */
export function findDressiness({ outfit, pieces }: OutfitWithPieces): string {
  const asked = findFormality(outfit.prompt);
  if (asked) {
    return LEVELS.find(({ formality }) => formality === asked)?.name ?? UNKNOWN;
  }
  const itemScores = ownedItems(pieces)
    .filter(({ category }) => COUNTS.includes(category))
    .map(({ formalities = [] }) => formalities.flatMap(formality => SCORES[formality] ?? []))
    .filter(scores => scores.length > 0)
    .map(average);
  if (itemScores.length === 0) {
    return UNKNOWN;
  }
  const score = average(itemScores);
  return LEVELS.find(({ below }) => score < below)?.name ?? UNKNOWN;
}
