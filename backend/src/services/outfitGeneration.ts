import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { findMissingParts } from '../domain/outfitChecks';
import { describeTastePicks } from '../domain/userProfile';
import { RequestError } from '../shared/requestError';
import { appGenerator, type OutfitBrief } from './outfitGenerators';
import { MAX_CLICKS_PER_DAY, recordClick, requireClicksLeft } from './outfitQuota';

const RECENT_OUTFITS = 20;
const WORN_ONE_AT_A_TIME = ['Shoes', 'Bags'];

type Taste = Omit<OutfitBrief, 'wardrobe' | 'prompt' | 'selectedItems'>;

interface OutfitRequest {
  prompt?: string;
  selectedItemIds?: unknown;
}

export async function generateOutfitsForUser(userId: string, request: OutfitRequest) {
  const clicksUsed = await requireClicksLeft(userId);
  const wardrobe = await db.getItemsByUser(userId);
  requireCompleteOutfit(wardrobe);

  const { prompt } = request;
  const selectedItems = findSelectedItems(wardrobe, request);
  if (WORN_ONE_AT_A_TIME.some(category => selectedItems.filter(item => item.category === category).length > 1)) {
    throw new RequestError(400, 'Choose at most one pair of shoes and one bag.');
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
