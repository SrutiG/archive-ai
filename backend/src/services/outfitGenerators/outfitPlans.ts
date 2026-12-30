import type { WardrobeItem } from '../../domain';
import { shuffled } from '../../shared/shuffled';
import { findWaysToWear, type Occasion, type PieceToWear, type WayToWear } from './waysToWear';

/** What one outfit is built around: an idea that is as bold as asked, or two milder ones that add up to it. */
export type OutfitPlan = WayToWear[];

/** About three sets. Sooner than that, something else is better. */
const OUTFITS_BEFORE_AN_IDEA_RETURNS = 15;
/**
 * A person who asks for a surprise wants to see milder ideas too, but never one alone: told to add something to it by
 * itself, the AI mostly did not, and the outfit was a plain one.
 */
const SHARE_MILDER = 1 / 3;

/** Up to `count` plans, with no idea and no piece in two of them. */
export function planOutfits(occasion: Occasion, count: number): OutfitPlan[] {
  const ways = findWaysToWear(occasion);
  const boldEnough = ways.filter(({ isBoldEnough }) => isBoldEnough);
  const milder = ways.filter(({ isBoldEnough }) => !isBoldEnough);
  const rested = boldEnough.filter(({ outfitsSince }) => outfitsSince >= OUTFITS_BEFORE_AN_IDEA_RETURNS);
  const pairsWanted = Math.max(Math.round(count * SHARE_MILDER), count - rested.length);

  const plans: OutfitPlan[] = [];
  addPairs(plans, milder, pairsWanted);
  addSingles(plans, boldEnough, count);
  addPairs(plans, milder, count);
  // Shuffled, because the last ones are only spares
  return shuffled(addSpareChoices(plans, ways));
}

function addSingles(plans: OutfitPlan[], ways: WayToWear[], upTo: number): void {
  for (const way of ways) {
    const pieces = way.pieces.filter(({ item }) => !isPlanned(plans, item));
    // No more than it needs, because the same few shirts can show several ideas
    if (plans.length < upTo && pieces.length >= way.piecesNeeded) plans.push([{ ...way, pieces: pieces.slice(0, way.piecesNeeded) }]);
  }
}

/** Lets the AI choose between the pieces that no other outfit needs. */
function addSpareChoices(plans: OutfitPlan[], ways: WayToWear[]): OutfitPlan[] {
  const filled = [...plans];
  for (const [index, plan] of plans.entries()) {
    if (plan.length > 1) continue;
    const more = ways.find(({ name }) => name === plan[0].name)?.pieces.filter(({ item }) => !isPlanned(filled, item)) ?? [];
    filled[index] = [{ ...plan[0], pieces: [...plan[0].pieces, ...more] }];
  }
  return filled;
}

function addPairs(plans: OutfitPlan[], ways: WayToWear[], upTo: number): void {
  for (const [index, way] of ways.entries()) {
    if (plans.length >= upTo) return;
    const [pair] = ways.slice(index + 1).flatMap(other => combine(way, other, plans));
    if (pair) plans.push(pair);
  }
}

const isPlanned = (plans: OutfitPlan[], piece: WardrobeItem): boolean =>
  plans.some(plan => plan.some(({ pieces }) => pieces.some(({ item }) => item === piece)));

/** The two ideas in one outfit, for each choice of pieces that can be worn together. */
function combine(way: WayToWear, other: WayToWear, plans: OutfitPlan[]): OutfitPlan[] {
  const isPlannedWay = ({ name }: WayToWear) => plans.some(plan => plan.some(planned => planned.name === name));
  if (isPlannedWay(way) || isPlannedWay(other) || (way.isMuchMilder && other.isMuchMilder)) return [];
  return listChoices(way, plans).flatMap(pieces =>
    listChoices(other, plans)
      .map(otherPieces => [{ ...way, pieces }, { ...other, pieces: otherPieces }])
      .filter(([one, two]) => canShareAnOutfit(one, two) && canShareAnOutfit(two, one))
  );
}

function canShareAnOutfit(way: WayToWear, other: WayToWear): boolean {
  const otherKinds = kindsOf(other.pieces);
  // A closed coat hides a top
  if (/\b(the|a) closed\b/.test(way.how) && otherKinds.has('Tops')) return false;
  return ![...kindsOf(way.pieces)].some(kind => otherKinds.has(kind));
}

/** Each way to show the idea with one piece, or with all of them when it takes several. */
function listChoices({ pieces, piecesNeeded }: WayToWear, plans: OutfitPlan[]): PieceToWear[][] {
  const free = pieces.filter(({ item }) => !isPlanned(plans, item));
  if (piecesNeeded > 1) return free.length >= piecesNeeded ? [free] : [];
  return free.flatMap(({ item, goesWith }) => (goesWith.length > 0 ? goesWith.map(other => [{ item, goesWith: [other] }]) : [[{ item, goesWith }]]));
}

/** Two ideas for the same kind of piece get in each other's way, such as two for a shirt. */
const kindsOf = (pieces: PieceToWear[]): Set<string | undefined> => new Set(pieces.flatMap(({ item, goesWith }) => [item, ...goesWith]).flatMap(kindsOfPiece));

function kindsOfPiece({ category, subCategory }: WardrobeItem): Array<string | undefined> {
  if (category === 'Accessories') return [subCategory];
  // Worn closed or tucked in, it takes the place of a top
  return subCategory === 'Blazer' ? [category, 'Tops'] : [category];
}
