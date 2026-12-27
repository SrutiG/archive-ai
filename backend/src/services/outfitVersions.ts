import type { GeneratorVersion, WardrobeItem } from '../domain';
import { RequestError } from '../shared/requestError';
import { findItemIds, generateFromWardrobe, loadTaste } from './outfitGeneration';
import { styleOutfits, type StylistFeature } from './stylist';

/** Answers a past request again. Each outfit is a list of item ids. */
type OutfitVersion = (userId: string, wardrobe: WardrobeItem[], prompt: string) => Promise<string[][]>;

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
 * The user's own answers to this request are left out, or the stylist could copy an outfit they already liked.
 */
const makeStylistOutfits = (feature: StylistFeature): OutfitVersion => async (userId, wardrobe, prompt) => {
  const taste = await loadTaste(userId);
  const isAboutAnotherRequest = (outfit: { prompt?: string }) => outfit.prompt?.trim() !== prompt;
  const outfits = await styleOutfits(
    {
      ...taste,
      savedOutfits: taste.savedOutfits.filter(isAboutAnotherRequest),
      feedback: taste.feedback.filter(isAboutAnotherRequest),
      wardrobe,
      prompt,
      selectedItems: [],
    },
    feature
  );
  return outfits.map(outfit => outfit.items.map(item => item.id));
};

/** Every way of making outfits that can be compared, on the comparison page and in the test bench. */
export const OUTFIT_VERSIONS: Record<GeneratorVersion, OutfitVersion> = {
  original: makeOriginalOutfits,
  stylist: makeStylistOutfits('outfitStylist'),
  strongStylist: makeStylistOutfits('strongOutfitStylist'),
};
