import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { ComparisonChoice, GeneratorVersion, OutfitComparison, WardrobeItem } from '../domain';
import { findMissingParts } from '../domain/outfitChecks';
import { RequestError } from '../shared/requestError';
import { findItemIds, generateFromWardrobe } from './outfitGeneration';
import { styleOutfits } from './stylist';

const MAX_REQUESTS = 10;
const RECENT_OUTFITS = 20;
const CHOICES: ComparisonChoice[] = ['left', 'right', 'tie'];

/** Which version a side came from stays hidden until the last request is judged. */
interface OpenComparison {
  id: string;
  prompt: string;
  left: string[][];
  right: string[][];
}

export interface ComparisonProgress {
  total: number;
  judged: number;
  open?: OpenComparison;
  /** How often each version was preferred. Only there once every request is judged. */
  results?: Record<GeneratorVersion | 'tie', number>;
}

export async function getComparisonProgress(userId: string): Promise<ComparisonProgress> {
  const comparisons = await db.getOutfitComparisons(userId);
  const total = comparisons.length + (await findRequestsLeft(userId, comparisons)).length;
  const open = comparisons.find(comparison => !comparison.choice);
  const judged = comparisons.filter(comparison => comparison.choice);

  if (open) {
    return { total, judged: judged.length, open: hideVersions(open) };
  }
  const isFinished = total > 0 && judged.length === total;
  return { total, judged: judged.length, results: isFinished ? countChoices(judged) : undefined };
}

/** Makes outfits with both versions for the next past request, unless one is still waiting for an answer. */
export async function startNextComparison(userId: string): Promise<ComparisonProgress> {
  const comparisons = await db.getOutfitComparisons(userId);
  const [prompt] = await findRequestsLeft(userId, comparisons);
  if (comparisons.some(comparison => !comparison.choice) || !prompt) {
    return getComparisonProgress(userId);
  }

  const wardrobe = await db.getItemsByUser(userId);
  if (findMissingParts(wardrobe).length > 0) {
    throw new RequestError(400, 'Add at least one top, one bottom and one pair of shoes first.');
  }
  const [original, stylist] = await Promise.all([
    makeOriginalOutfits(userId, wardrobe, prompt),
    makeStylistOutfits(userId, wardrobe, prompt),
  ]);
  const isStylistLeft = Math.random() < 0.5;

  await db.insertOutfitComparison(userId, {
    id: uuidv4(),
    prompt,
    leftVersion: isStylistLeft ? 'stylist' : 'original',
    leftOutfits: isStylistLeft ? stylist : original,
    rightVersion: isStylistLeft ? 'original' : 'stylist',
    rightOutfits: isStylistLeft ? original : stylist,
    createdAt: new Date().toISOString(),
  });
  return getComparisonProgress(userId);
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

/** Past requests that are not compared yet, newest first. */
async function findRequestsLeft(userId: string, comparisons: OutfitComparison[]): Promise<string[]> {
  const compared = new Set(comparisons.map(comparison => comparison.prompt));
  const outfits = await db.getAllUserOutfits(userId);
  const prompts = new Set(outfits.flatMap(outfit => outfit.prompt?.trim() || []));
  return [...prompts]
    .filter(prompt => !compared.has(prompt) && !refersToSelectedItems(prompt))
    .slice(0, Math.max(0, MAX_REQUESTS - comparisons.length));
}

/** "Outfits with these shoes" cannot be asked again, because the chosen items were not kept. */
const refersToSelectedItems = (prompt: string): boolean => /\bthese\b/i.test(prompt);

async function makeOriginalOutfits(userId: string, wardrobe: WardrobeItem[], prompt: string): Promise<string[][]> {
  try {
    const { outfits } = await generateFromWardrobe(userId, wardrobe, { prompt });
    return findItemIds(outfits, wardrobe);
  } catch (error) {
    // Its keyword filter can turn a request down. The user would get no outfits, so compare that.
    if (error instanceof RequestError) return [];
    throw error;
  }
}

/**
 * The user's own answers to this request are left out, or the new version could copy an outfit they already liked.
 */
async function makeStylistOutfits(userId: string, wardrobe: WardrobeItem[], prompt: string): Promise<string[][]> {
  const [profile, savedOutfits, feedback, recentOutfits] = await Promise.all([
    db.getProfile(userId),
    db.getSavedOutfits(userId),
    db.getFeedback(userId),
    db.getRecentlyShownOutfits(userId, RECENT_OUTFITS),
  ]);
  const isAboutAnotherRequest = (outfit: { prompt?: string }) => outfit.prompt?.trim() !== prompt;
  const outfits = await styleOutfits({
    wardrobe,
    prompt,
    selectedItems: [],
    stylePreferences: profile?.stylePreferences,
    savedOutfits: savedOutfits.filter(isAboutAnotherRequest),
    feedback: feedback.filter(isAboutAnotherRequest),
    recentOutfits,
  });
  return outfits.map(outfit => outfit.items.map(item => item.id));
}

function hideVersions({ id, prompt, leftOutfits, rightOutfits }: OutfitComparison): OpenComparison {
  return { id, prompt, left: leftOutfits, right: rightOutfits };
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
