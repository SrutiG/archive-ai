import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { ComparisonChoice, OutfitComparison, OutfitStrategy, WardrobeItem } from '../domain';
import { findMissingParts } from '../domain/outfitChecks';
import { RequestError } from '../shared/requestError';
import { loadTaste } from './outfitGeneration';
import { type GeneratedOutfit, OUTFIT_GENERATORS } from './outfitGenerators';

/** The two strategies that the page compares now. Answers about any other pair are kept, but not shown. */
const COMPARED = ['stylist', 'strongStylist'] as const satisfies OutfitStrategy[];
type ComparedStrategy = (typeof COMPARED)[number];

const MAX_REQUESTS = 10;
const MAX_NOTES_LENGTH = 1_000;
const CHOICES: ComparisonChoice[] = ['left', 'right', 'tie'];

/** Which strategy a side came from stays hidden until the last request is judged. */
interface OpenComparison {
  id: string;
  prompt: string;
  /** Item ids. Null if this strategy made no outfits for the request. */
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
  /** How often each strategy's outfit was preferred. Only there once every request is judged. */
  results?: Record<ComparedStrategy | 'tie', number>;
}

export async function getComparisonProgress(userId: string): Promise<ComparisonProgress> {
  const comparisons = await getCurrentComparisons(userId);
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

/** Makes outfits with both strategies for the next past request, unless some are still waiting for an answer. */
export async function startNextComparison(userId: string): Promise<ComparisonProgress> {
  const comparisons = await getCurrentComparisons(userId);
  const [prompt] = await findRequestsLeft(userId, new Set(comparisons.map(comparison => comparison.prompt)));
  if (comparisons.some(comparison => !comparison.choice) || !prompt) {
    return getComparisonProgress(userId);
  }

  const wardrobe = await db.getItemsByUser(userId);
  if (findMissingParts(wardrobe).length > 0) {
    throw new RequestError(400, 'Add at least one top, one bottom and one pair of shoes first.');
  }
  const [stylist, strongStylist] = await Promise.all(
    COMPARED.map(async strategy => {
      const outfits = await answerPastRequest(strategy, { userId, wardrobe, prompt });
      return outfits.map(({ items }) => items.map(({ id }) => id));
    })
  );
  // One created time for each, because it is what keeps them in order.
  const startedAt = Date.now();
  for (const [index, pair] of pairOutfits(stylist, strongStylist).entries()) {
    await db.insertOutfitComparison(userId, {
      ...pair,
      id: uuidv4(),
      prompt,
      createdAt: new Date(startedAt + index).toISOString(),
    });
  }
  return getComparisonProgress(userId);
}

interface PastRequest {
  userId: string;
  wardrobe: WardrobeItem[];
  prompt: string;
}

/** What the user said about this request is left out, or the generator could copy an outfit they already liked. */
export async function answerPastRequest(
  strategy: OutfitStrategy,
  { userId, wardrobe, prompt }: PastRequest
): Promise<GeneratedOutfit[]> {
  const taste = await loadTaste(userId);
  const isAboutAnotherRequest = (outfit: { prompt?: string }) => outfit.prompt?.trim() !== prompt;
  const { outfits } = await OUTFIT_GENERATORS[strategy].makeOutfits({
    ...taste,
    savedOutfits: taste.savedOutfits.filter(isAboutAnotherRequest),
    feedback: taste.feedback.filter(isAboutAnotherRequest),
    comparisons: taste.comparisons.filter(isAboutAnotherRequest),
    wardrobe,
    prompt,
    selectedItems: [],
  });
  return outfits;
}

type OutfitPair = Pick<OutfitComparison, 'leftStrategy' | 'leftOutfits' | 'rightStrategy' | 'rightOutfits'>;

/** Picks the sides again for each pair, so that one answer does not give away the next. */
function pairOutfits(stylist: string[][], strongStylist: string[][]): OutfitPair[] {
  // A strategy without outfits still has to be judged once.
  const pairCount = Math.max(1, Math.min(stylist.length, strongStylist.length));
  return Array.from({ length: pairCount }, (_, index): OutfitPair => {
    const outfit = stylist.slice(index, index + 1);
    const strongOutfit = strongStylist.slice(index, index + 1);
    return Math.random() < 0.5
      ? { leftStrategy: 'stylist', leftOutfits: outfit, rightStrategy: 'strongStylist', rightOutfits: strongOutfit }
      : { leftStrategy: 'strongStylist', leftOutfits: strongOutfit, rightStrategy: 'stylist', rightOutfits: outfit };
  });
}

interface ComparisonAnswer {
  choice?: unknown;
  notes?: unknown;
}

export async function judgeComparison(userId: string, id: string, answer: ComparisonAnswer): Promise<ComparisonProgress> {
  const comparison = (await db.getOutfitComparisons(userId)).find(own => own.id === id);
  if (!comparison) {
    throw new RequestError(404, 'Comparison not found');
  }
  const known = CHOICES.find(option => option === answer.choice);
  if (!known) {
    throw new RequestError(400, 'Choose "left", "right" or "tie"');
  }
  const notes = typeof answer.notes === 'string' ? answer.notes.trim() : '';
  if (notes.length > MAX_NOTES_LENGTH) {
    throw new RequestError(400, `Keep your note under ${MAX_NOTES_LENGTH} characters.`);
  }
  await db.updateComparisonChoice(id, known, notes);
  return getComparisonProgress(userId);
}

async function getCurrentComparisons(userId: string): Promise<OutfitComparison[]> {
  const comparisons = await db.getOutfitComparisons(userId);
  return comparisons.filter(({ leftStrategy, rightStrategy }) => isCompared(leftStrategy) && isCompared(rightStrategy));
}

const isCompared = (strategy: string): strategy is ComparedStrategy =>
  COMPARED.some(compared => compared === strategy);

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

function countChoices(judged: OutfitComparison[]): Record<ComparedStrategy | 'tie', number> {
  const winners = judged.map(({ choice, leftStrategy, rightStrategy }) => {
    if (choice === 'tie') return 'tie';
    return choice === 'left' ? leftStrategy : rightStrategy;
  });
  const count = (winner: ComparedStrategy | 'tie') => winners.filter(other => other === winner).length;
  return { stylist: count('stylist'), strongStylist: count('strongStylist'), tie: count('tie') };
}
