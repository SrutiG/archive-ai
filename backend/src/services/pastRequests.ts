import * as db from '../database';
import type { OutfitStrategy, WardrobeItem } from '../domain';
import { loadTaste } from './outfitGeneration';
import { OUTFIT_GENERATORS } from './outfitGenerators';

/** What the user asked for before, newest first, where the same request can be made again. */
export async function findPastRequests(userId: string): Promise<string[]> {
  const outfits = await db.getAllUserOutfits(userId);
  const prompts = new Set(outfits.flatMap(outfit => outfit.prompt?.trim() || []));
  return [...prompts].filter(prompt => !refersToSelectedItems(prompt));
}

/** "Outfits with these shoes" cannot be asked again, because the chosen items were not kept. */
const refersToSelectedItems = (prompt: string): boolean => /\bthese\b/i.test(prompt);

interface PastRequest {
  userId: string;
  wardrobe: WardrobeItem[];
  prompt: string;
}

/**
 * Each outfit is a list of item ids. What the user said about this request is left out, or the
 * generator could copy an outfit they already liked.
 */
export async function answerPastRequest(
  strategy: OutfitStrategy,
  { userId, wardrobe, prompt }: PastRequest
): Promise<string[][]> {
  const taste = await loadTaste(userId);
  const isAboutAnotherRequest = (outfit: { prompt?: string }) => outfit.prompt?.trim() !== prompt;
  const outfits = await OUTFIT_GENERATORS[strategy].makeOutfits({
    ...taste,
    savedOutfits: taste.savedOutfits.filter(isAboutAnotherRequest),
    feedback: taste.feedback.filter(isAboutAnotherRequest),
    comparisons: taste.comparisons.filter(isAboutAnotherRequest),
    wardrobe,
    prompt,
    selectedItems: [],
  });
  return outfits.map(outfit => outfit.items.map(item => item.id));
}
