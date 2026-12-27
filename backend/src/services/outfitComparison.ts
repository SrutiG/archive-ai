import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { ComparisonChoice, GeneratorVersion, OutfitComparison } from '../domain';
import { findMissingParts } from '../domain/outfitChecks';
import { RequestError } from '../shared/requestError';
import { OUTFIT_VERSIONS } from './outfitVersions';

const MAX_REQUESTS = 10;
const CHOICES: ComparisonChoice[] = ['left', 'right', 'tie'];

/** Which version a side came from stays hidden until the last request is judged. */
interface OpenComparison {
  id: string;
  prompt: string;
  /** Item ids. Null if this version made no outfits for the request. */
  left: string[] | null;
  right: string[] | null;
  /** Which of the request's outfits this is, starting at 1. */
  outfitNumber: number;
  outfitCount: number;
}

export interface ComparisonProgress {
  /** Counts requests. Each has several outfits to judge. */
  total: number;
  judged: number;
  open?: OpenComparison;
  /** How often each version's outfit was preferred. Only there once every request is judged. */
  results?: Record<GeneratorVersion | 'tie', number>;
}

export async function getComparisonProgress(userId: string): Promise<ComparisonProgress> {
  const comparisons = await getUsableComparisons(userId);
  const requests = new Set(comparisons.map(comparison => comparison.prompt));
  const unjudged = comparisons.filter(comparison => !comparison.choice);
  const total = requests.size + (await findRequestsLeft(userId, requests)).length;
  const judged = requests.size - new Set(unjudged.map(comparison => comparison.prompt)).size;

  if (unjudged.length > 0) {
    return { total, judged, open: describeOpen(unjudged[0], comparisons) };
  }
  const isFinished = total > 0 && judged === total;
  return { total, judged, results: isFinished ? countChoices(comparisons) : undefined };
}

/** Makes outfits with both versions for the next past request, unless some are still waiting for an answer. */
export async function startNextComparison(userId: string): Promise<ComparisonProgress> {
  const comparisons = await getUsableComparisons(userId);
  const [prompt] = await findRequestsLeft(userId, new Set(comparisons.map(comparison => comparison.prompt)));
  if (comparisons.some(comparison => !comparison.choice) || !prompt) {
    return getComparisonProgress(userId);
  }

  const wardrobe = await db.getItemsByUser(userId);
  if (findMissingParts(wardrobe).length > 0) {
    throw new RequestError(400, 'Add at least one top, one bottom and one pair of shoes first.');
  }
  const [original, stylist] = await Promise.all([
    OUTFIT_VERSIONS.original(userId, wardrobe, prompt),
    OUTFIT_VERSIONS.stylist(userId, wardrobe, prompt),
  ]);
  // One created time for each, because it is what keeps them in order.
  const startedAt = Date.now();
  for (const [index, pair] of pairOutfits(original, stylist).entries()) {
    await db.insertOutfitComparison(userId, {
      ...pair,
      id: uuidv4(),
      prompt,
      createdAt: new Date(startedAt + index).toISOString(),
    });
  }
  return getComparisonProgress(userId);
}

type OutfitPair = Pick<OutfitComparison, 'leftVersion' | 'leftOutfits' | 'rightVersion' | 'rightOutfits'>;

/** Picks the sides again for each pair, so that one answer does not give away the next. */
function pairOutfits(original: string[][], stylist: string[][]): OutfitPair[] {
  // A version without outfits still has to be judged once.
  const pairCount = Math.max(1, Math.min(original.length, stylist.length));
  return Array.from({ length: pairCount }, (_, index): OutfitPair => {
    const originalOutfit = original.slice(index, index + 1);
    const stylistOutfit = stylist.slice(index, index + 1);
    return Math.random() < 0.5
      ? { leftVersion: 'stylist', leftOutfits: stylistOutfit, rightVersion: 'original', rightOutfits: originalOutfit }
      : { leftVersion: 'original', leftOutfits: originalOutfit, rightVersion: 'stylist', rightOutfits: stylistOutfit };
  });
}

export async function judgeComparison(userId: string, id: string, choice: unknown): Promise<ComparisonProgress> {
  const comparison = (await db.getOutfitComparisons(userId)).find(own => own.id === id);
  if (!comparison) {
    throw new RequestError(404, 'Comparison not found');
  }
  const known = CHOICES.find(option => option === choice);
  if (!known) {
    throw new RequestError(400, 'Choose "left", "right" or "tie"');
  }
  await db.updateComparisonChoice(id, known);
  return getComparisonProgress(userId);
}

/** Leaves out unanswered comparisons of whole sets, from before outfits were judged one by one. */
async function getUsableComparisons(userId: string): Promise<OutfitComparison[]> {
  const comparisons = await db.getOutfitComparisons(userId);
  return comparisons.filter(({ choice, leftOutfits, rightOutfits }) =>
    choice || (leftOutfits.length <= 1 && rightOutfits.length <= 1)
  );
}

/** Past requests that are not compared yet, newest first. */
async function findRequestsLeft(userId: string, compared: Set<string>): Promise<string[]> {
  return (await findPastRequests(userId))
    .filter(prompt => !compared.has(prompt))
    .slice(0, Math.max(0, MAX_REQUESTS - compared.size));
}

/** What the user asked for before, newest first, where the same request can be made again. */
export async function findPastRequests(userId: string): Promise<string[]> {
  const outfits = await db.getAllUserOutfits(userId);
  const prompts = new Set(outfits.flatMap(outfit => outfit.prompt?.trim() || []));
  return [...prompts].filter(prompt => !refersToSelectedItems(prompt));
}

/** "Outfits with these shoes" cannot be asked again, because the chosen items were not kept. */
const refersToSelectedItems = (prompt: string): boolean => /\bthese\b/i.test(prompt);

function describeOpen(open: OutfitComparison, comparisons: OutfitComparison[]): OpenComparison {
  const sameRequest = comparisons.filter(comparison => comparison.prompt === open.prompt);
  return {
    id: open.id,
    prompt: open.prompt,
    left: open.leftOutfits[0] ?? null,
    right: open.rightOutfits[0] ?? null,
    outfitNumber: sameRequest.indexOf(open) + 1,
    outfitCount: sameRequest.length,
  };
}

function countChoices(judged: OutfitComparison[]): Record<GeneratorVersion | 'tie', number> {
  const results = { original: 0, stylist: 0, tie: 0 };
  for (const { choice, leftVersion, rightVersion } of judged) {
    if (choice === 'left') results[leftVersion] += 1;
    else if (choice === 'right') results[rightVersion] += 1;
    else results.tie += 1;
  }
  return results;
}
