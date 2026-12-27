import * as db from '../database';
import type { GeneratorVersion, WardrobeItem } from '../domain';
import { RequestError } from '../shared/requestError';
import { findItemIds, generateFromWardrobe } from './outfitGeneration';
import { styleOutfits } from './stylist';

/** Answers a past request again. Each outfit is a list of item ids. */
type OutfitVersion = (userId: string, wardrobe: WardrobeItem[], prompt: string) => Promise<string[][]>;

const RECENT_OUTFITS = 20;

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

/** Every way of making outfits that can be compared, on the comparison page and in the test bench. */
export const OUTFIT_VERSIONS: Record<GeneratorVersion, OutfitVersion> = {
  original: makeOriginalOutfits,
  stylist: makeStylistOutfits,
};
