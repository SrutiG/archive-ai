import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { ignoreComfort, OUTFIT_COMFORTS, staysComfortable } from '../domain/comfort';
import { findColdGaps, hasLayersForCold, isFreezing } from '../domain/coldWeather';
import { findHairDetails } from '../domain/hair';
import { leaveOutWarmPieces } from '../domain/hotWeather';
import { canBeWornTogether, clothesIn, findMissingParts, includesShoes } from '../domain/outfitChecks';
import { readPickedFahrenheit } from '../domain/requestedTemperature';
import { describeTastePicks, onlyLikesBlack, wearsShoes } from '../domain/userProfile';
import { getAppVersion } from '../shared/appVersion';
import { RequestError } from '../shared/requestError';
import { addGuides, appGenerator, type CheckedOutfitSet, type GeneratedOutfit, OUTFITS_SHOWN, type OutfitBrief, type OutfitSet } from './outfitGenerators';
import { recordClick, requireClicksLeft } from './outfitQuota';

const RECENT_OUTFITS = 20;
/** Long enough to tell which ideas have become familiar. */
const OUTFITS_REMEMBERED = 400;
/** A wardrobe without winter clothes lacks everything, and a long list reads as a reproach. */
const MAX_GAPS_NAMED = 3;
/** With fewer clothes than this, adding some is the surest way to get more outfits. */
const SMALL_WARDROBE = 25;

type Taste = Omit<OutfitBrief, 'wardrobe' | 'prompt' | 'selectedItems'>;

export interface OutfitRequest {
  prompt?: string;
  selectedItemIds?: unknown;
  comfort?: unknown;
}

export async function generateOutfitsForUser(userId: string, request: OutfitRequest) {
  const { clicksUsed, maxClicks } = await requireClicksLeft(userId);
  const allItems = await db.getItemsByUser(userId);
  const brief = await prepareBrief(userId, allItems, request);
  const set = await appGenerator.makeOutfits(brief);
  const { outfits, fahrenheit } = set;
  await saveOutfitSet(userId, { ...request, selectedItems: brief.selectedItems }, set);
  await recordClick(userId, clicksUsed);
  return {
    outfits: outfits.map(({ items, worn, reason, tips, hairTip }) => ({
      items: items.map(item => item.title),
      worn: addGuides(worn, items),
      justification: reason,
      stylingSuggestions: tips,
      hairTip,
    })),
    warning: [explainFewOutfits(outfits.length, allItems), warnAboutCold({ outfits, fahrenheit }, allItems)].filter(Boolean).join(' ') || undefined,
    clicksUsed,
    maxClicks,
  };
}

async function saveOutfitSet(
  userId: string,
  { prompt, comfort, selectedItems }: OutfitRequest & Pick<OutfitBrief, 'selectedItems'>,
  { outfits, leftOut, fahrenheit }: CheckedOutfitSet
): Promise<void> {
  const id = uuidv4();
  await db.insertOutfitSet(userId, {
    id,
    prompt,
    comfort: OUTFIT_COMFORTS.find(choice => choice === comfort),
    selectedItemIds: selectedItems.map(item => item.id),
    fahrenheit,
    model: appGenerator.model,
    appVersion: getAppVersion(),
    leftOut: leftOut.map(toShownOutfit),
  });
  await db.insertShownOutfits(userId, outfits.map(toShownOutfit), { id, prompt });
}

const toShownOutfit = ({ items, worn, reason, tips, hairTip }: GeneratedOutfit) => ({
  itemIds: items.map(item => item.id),
  pieces: items,
  worn,
  justification: reason,
  stylingSuggestions: tips,
  hairTip,
});

/** What a generator gets for this request. Leaves out the clothes that the request or the person rules out. */
export async function prepareBrief(userId: string, allItems: WardrobeItem[], request: OutfitRequest): Promise<OutfitBrief> {
  const [profile, taste] = await Promise.all([db.getProfile(userId), loadTaste(userId)]);
  const needsShoes = wearsShoes(profile ?? {});
  const wardrobe = chooseForHeat(chooseByComfort(needsShoes ? allItems : leaveOutShoes(allItems, request), request), request);
  const selectedItems = findSelectedItems(wardrobe, request);
  requireCompleteOutfit(wardrobe, needsShoes);
  if (!canBeWornTogether(selectedItems)) {
    throw new RequestError(400, 'Choose at most one pair of shoes, one bag, one hat, one scarf and one pair of gloves.');
  }
  return { ...taste, wardrobe, prompt: request.prompt, selectedItems };
}

function explainFewOutfits(count: number, ownedItems: WardrobeItem[]): string | undefined {
  if (count >= OUTFITS_SHOWN) return undefined;
  const explanation = `We couldn't find ${OUTFITS_SHOWN} outfits this time that suit your plan and differ enough from each other and your recent ones.`;
  return clothesIn(ownedItems).size < SMALL_WARDROBE ? `${explanation} Add more of your clothes to get more outfits.` : explanation;
}

/** Says so when the clothes are not enough for the weather, because the outfits alone look as if they were. */
function warnAboutCold({ outfits, fahrenheit }: OutfitSet, ownedItems: WardrobeItem[]): string | undefined {
  if (fahrenheit === null) return undefined;
  const gaps = findColdGaps(ownedItems, fahrenheit).slice(0, MAX_GAPS_NAMED);
  const areTooLight = outfits.some(({ items }) => !hasLayersForCold(items, fahrenheit));
  if (gaps.length === 0 && !areTooLight) return undefined;
  return [
    'These may not keep you warm in this weather.',
    areTooLight && 'They have fewer layers than it calls for.',
    gaps.length > 0 && `Your wardrobe has no ${new Intl.ListFormat('en-US', { type: 'disjunction' }).format(gaps)}. Add any that you own.`,
    isFreezing(fahrenheit) && 'Keep your time outside short.',
  ].filter(Boolean).join(' ');
}

/** What the user has said and seen, which a generator learns from. */
export async function loadTaste(userId: string): Promise<Taste> {
  const [profile, styleRules, savedOutfits, feedback, comparisons, seenOutfits] = await Promise.all([
    db.getProfile(userId),
    db.getStyleRules(userId),
    db.getSavedOutfits(userId),
    db.getFeedback(userId),
    db.getOutfitComparisons(userId),
    db.getSeenOutfits(userId, OUTFITS_REMEMBERED),
  ]);
  return {
    stylePreferences: profile?.stylePreferences,
    tastePicks: describeTastePicks(profile ?? {}),
    favoriteStyles: profile?.favoriteStyles,
    hair: findHairDetails(profile ?? {}),
    onlyLikesBlack: onlyLikesBlack(profile ?? {}),
    styleRules,
    savedOutfits,
    feedback,
    comparisons,
    recentOutfits: seenOutfits.slice(0, RECENT_OUTFITS).map(({ itemIds }) => itemIds),
    seenOutfits,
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

/** Done here because the AI took wool trousers and a leather blazer for 110°F. When it reads the temperature itself, its outfits are checked. */
function chooseForHeat(items: WardrobeItem[], request: OutfitRequest): WardrobeItem[] {
  const fahrenheit = readPickedFahrenheit(request.prompt);
  return fahrenheit === undefined ? items : leaveOutWarmPieces(items, fahrenheit, findSelectedItems(items, request));
}

/** Keeps a pair that the user picked for this outfit. */
function leaveOutShoes(items: WardrobeItem[], request: OutfitRequest): WardrobeItem[] {
  const selectedItems = findSelectedItems(items, request);
  return items.filter(item => !includesShoes([item]) || selectedItems.includes(item));
}

function requireCompleteOutfit(wardrobe: WardrobeItem[], needsShoes: boolean): void {
  const missingCategories = findMissingParts(wardrobe, needsShoes).map(part => (part === 'shoes' ? part : `${part}s`));
  if (missingCategories.length > 0) {
    const needed = needsShoes ? 'one top, bottom, and pair of shoes' : 'one top and bottom';
    throw new RequestError(400, `Need at least ${needed} to generate outfits`, {
      missingCategories,
    });
  }
}

function findSelectedItems(wardrobe: WardrobeItem[], { selectedItemIds }: OutfitRequest): WardrobeItem[] {
  const ids = Array.isArray(selectedItemIds) ? selectedItemIds : [];
  return wardrobe.filter(item => ids.includes(item.id));
}
