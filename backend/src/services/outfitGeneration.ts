import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { groupByCategory } from '../domain/categories';
import { findMissingParts } from '../domain/outfitChecks';
import { normalizeTitleKey } from '../domain/titles';
import {
  buildContextFilterSummary,
  extractContextFilters,
  filterItemsForContext,
  generateOutfits,
  getCoreCategoryFlags,
  type CoreCategory,
  type FilteredItemsResult,
} from '../llmService';
import { RequestError } from '../shared/requestError';
import { getFeedbackSummary } from './feedback';
import { MAX_CLICKS_PER_DAY, recordClick, requireClicksLeft } from './outfitQuota';
import { styleOutfits } from './stylist';
import type { StylistRequest } from './stylistPrompt';

const REQUIRED_CATEGORIES: CoreCategory[] = ['tops', 'bottoms', 'shoes'];

/** A small wardrobe is used whole. Filtering it would leave too little to combine. */
const MIN_ITEMS_TO_FILTER = 26;
const MIN_ITEMS_PER_FILTERED_CATEGORY = 3;
const FILTERED_CATEGORIES = ['Tops', 'Bottoms', 'Shoes', 'Jewelry'];

const RECENT_OUTFITS = 20;
const WORN_ONE_AT_A_TIME = ['Shoes', 'Bags'];

type Taste = Pick<StylistRequest, 'stylePreferences' | 'savedOutfits' | 'feedback' | 'recentOutfits'>;

interface OutfitRequest {
  prompt?: string;
  selectedItemIds?: unknown;
}

interface ItemSelection {
  items: WardrobeItem[];
  appliedFilters?: FilteredItemsResult['appliedFilters'];
  filterSummary?: string;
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

  const outfits = await styleOutfits({ ...(await loadTaste(userId)), wardrobe, prompt, selectedItems });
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

/** What the user has said and seen, which the stylist learns from. */
export async function loadTaste(userId: string): Promise<Taste> {
  const [profile, savedOutfits, feedback, recentOutfits] = await Promise.all([
    db.getProfile(userId),
    db.getSavedOutfits(userId),
    db.getFeedback(userId),
    db.getRecentlyShownOutfits(userId, RECENT_OUTFITS),
  ]);
  return { stylePreferences: profile?.stylePreferences, savedOutfits, feedback, recentOutfits };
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

/** The first generator, kept to compare new ones with. The app no longer uses it. */
export async function generateFromWardrobe(userId: string, wardrobe: WardrobeItem[], request: OutfitRequest) {
  requireCompleteWardrobe(wardrobe);

  const { prompt } = request;
  const selectedItems = findSelectedItems(wardrobe, request);
  const { items, appliedFilters, filterSummary } = selectItems(wardrobe, prompt, selectedItems);

  const feedback = await db.getFeedback(userId);
  const outfits = await generateOutfits(
    groupByCategory(items),
    (await db.getProfile(userId)) ?? {},
    describeRequest(prompt, filterSummary),
    feedback,
    await getFeedbackSummary(userId, feedback),
    selectedItems,
    await db.getSavedOutfits(userId),
    userId
  );
  return { outfits, appliedFilters, filterSummary };
}

/** This generator names items by title. */
export function findItemIds(outfits: Array<{ items: string[] }>, wardrobe: WardrobeItem[]): string[][] {
  const idByTitle = new Map(wardrobe.map(item => [normalizeTitleKey(item.title), item.id]));
  return outfits.map(outfit => outfit.items.flatMap(title => idByTitle.get(normalizeTitleKey(title)) ?? []));
}

function requireCompleteWardrobe(wardrobe: WardrobeItem[]): void {
  const missingCategories = findMissingCategories(wardrobe);
  if (missingCategories.length > 0) {
    throw new RequestError(400, 'Need at least one top, bottom, and pair of shoes to generate outfits', {
      missingCategories,
    });
  }
  const categories = countCategories(wardrobe);
  if (categories < 2) {
    throw new RequestError(400, 'Need at least 2 different categories to generate outfits', { categories });
  }
}

/** Narrows a large wardrobe to the items that suit the prompt, such as its season or occasion. */
function selectItems(
  wardrobe: WardrobeItem[],
  prompt: string | undefined,
  selectedItems: WardrobeItem[]
): ItemSelection {
  if (!isLargeEnoughToFilter(wardrobe)) {
    return { items: wardrobe };
  }

  const filters = extractContextFilters(prompt);
  const { filteredItems: items, appliedFilters } = filterItemsForContext(wardrobe, filters, selectedItems);
  const filterSummary = buildContextFilterSummary(appliedFilters, filters) || undefined;
  const refuse = (message: string, details = {}) =>
    new RequestError(400, message, { ...details, appliedFilters, filterSummary });

  if (items.length === 0) {
    throw refuse('No wardrobe items match the provided context filters. Try broadening your request or update your wardrobe attributes.');
  }
  if (countCategories(items) < 2) {
    throw refuse('Context filters left fewer than two categories to build outfits. Broaden the request or add more attributes to your wardrobe items.');
  }
  const missingCategories = findMissingCategories(items);
  if (missingCategories.length > 0) {
    throw refuse('Context filters removed required categories needed to generate complete outfits.', {
      missingCategories,
    });
  }
  return { items, appliedFilters, filterSummary };
}

function isLargeEnoughToFilter(wardrobe: WardrobeItem[]): boolean {
  const groups = groupByCategory(wardrobe);
  return (
    wardrobe.length >= MIN_ITEMS_TO_FILTER &&
    FILTERED_CATEGORIES.every(category => (groups[category]?.length ?? 0) >= MIN_ITEMS_PER_FILTERED_CATEGORY)
  );
}

function findMissingCategories(items: WardrobeItem[]): CoreCategory[] {
  const present = new Set(items.flatMap(item => getCoreCategoryFlags(item, item.title)));
  return REQUIRED_CATEGORIES.filter(category => !present.has(category));
}

const countCategories = (items: WardrobeItem[]): number => new Set(items.map(item => item.category)).size;

function describeRequest(prompt: string | undefined, filterSummary: string | undefined): string {
  const parts = [prompt?.trim()];
  if (filterSummary) {
    parts.push(`Context filter summary: ${filterSummary}. Prioritize items that satisfy these attributes.`);
  }
  return parts.filter(Boolean).join(' ');
}
