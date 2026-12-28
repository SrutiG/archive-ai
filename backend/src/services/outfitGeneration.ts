import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { ignoreComfort, OUTFIT_COMFORTS, staysComfortable } from '../domain/comfort';
import { canBeWornTogether, findMissingParts } from '../domain/outfitChecks';
import { describeTastePicks } from '../domain/userProfile';
import { RequestError } from '../shared/requestError';
import { appGenerator, type OutfitBrief } from './outfitGenerators';
import { MAX_CLICKS_PER_DAY, recordClick, requireClicksLeft } from './outfitQuota';

const RECENT_OUTFITS = 20;

type Taste = Omit<OutfitBrief, 'wardrobe' | 'prompt' | 'selectedItems'>;

interface OutfitRequest {
  prompt?: string;
  selectedItemIds?: unknown;
  comfort?: unknown;
}

export async function generateOutfitsForUser(userId: string, request: OutfitRequest) {
  const clicksUsed = await requireClicksLeft(userId);
  const allItems = await db.getItemsByUser(userId);
  const { prompt } = request;
  const wardrobe = chooseByComfort(allItems, request);
  const selectedItems = findSelectedItems(wardrobe, request);
  requireCompleteOutfit(wardrobe);
  if (!canBeWornTogether(selectedItems)) {
    throw new RequestError(400, 'Choose at most one pair of shoes, one bag, one hat, one scarf and one pair of gloves.');
  }

  const outfits = await appGenerator.makeOutfits({ ...(await loadTaste(userId)), wardrobe, prompt, selectedItems });
  await db.insertShownOutfits(userId, outfits.map(({ items }) => items.map(item => item.id)), prompt);
  await recordClick(userId, clicksUsed);
  return {
    outfits: outfits.map(({ items, reason, tips }) => ({
      items: items.map(item => item.title),
      justification: reason,
      stylingSuggestions: tips,
    })),
    clicksUsed,
    maxClicks: MAX_CLICKS_PER_DAY,
  };
}

/** What the user has said and seen, which a generator learns from. */
export async function loadTaste(userId: string): Promise<Taste> {
  const [profile, styleRules, savedOutfits, feedback, comparisons, recentOutfits] = await Promise.all([
    db.getProfile(userId),
    db.getStyleRules(userId),
    db.getSavedOutfits(userId),
    db.getFeedback(userId),
    db.getOutfitComparisons(userId),
    db.getRecentlyShownOutfits(userId, RECENT_OUTFITS),
  ]);
  return {
    stylePreferences: profile?.stylePreferences,
    tastePicks: describeTastePicks(profile ?? {}),
    styleRules,
    savedOutfits,
    feedback,
    comparisons,
    recentOutfits,
  };
}

/** Keeps the pieces that stay comfortable for as long as the user asked, and the ones they picked for this outfit. */
function chooseByComfort(items: WardrobeItem[], request: OutfitRequest): WardrobeItem[] {
  const needed = OUTFIT_COMFORTS.find(comfort => comfort === request.comfort);
  if (!needed) return items;
  if (needed === 'any') return items.map(ignoreComfort);
  const selectedItems = findSelectedItems(items, request);
  return items.filter(item => staysComfortable(item, needed) || selectedItems.includes(item));
}

function requireCompleteOutfit(wardrobe: WardrobeItem[]): void {
  const missingCategories = findMissingParts(wardrobe).map(part => (part === 'shoes' ? part : `${part}s`));
  if (missingCategories.length > 0) {
    throw new RequestError(400, 'Need at least one top, bottom, and pair of shoes to generate outfits', {
      missingCategories,
    });
  }
}

function findSelectedItems(wardrobe: WardrobeItem[], { selectedItemIds }: OutfitRequest): WardrobeItem[] {
  const ids = Array.isArray(selectedItemIds) ? selectedItemIds : [];
  return wardrobe.filter(item => ids.includes(item.id));
}
