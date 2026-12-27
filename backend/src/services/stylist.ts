import { AIServiceError, arrayOf, objectSchema, requestJson, STRING } from '../aiClient';
import type { WardrobeItem } from '../domain';
import { isRepeat, isWearable } from '../domain/outfitChecks';
import { buildStylistMessages, type StylistRequest } from './stylistPrompt';

export interface StyledOutfit {
  items: WardrobeItem[];
  reason: string;
  tips: string[];
}

interface OutfitAnswer {
  outfits: Array<{ items: number[]; reason: string; tips: string[] }>;
}

/** The same prompt and checks with different models. */
export type StylistFeature = 'outfitStylist' | 'strongOutfitStylist';

export const OUTFITS_SHOWN = 5;

/** One spare, because the checks below may turn an outfit down. */
const OUTFITS_REQUESTED = OUTFITS_SHOWN + 1;

const ANSWER_SCHEMA = objectSchema({
  outfits: arrayOf(
    objectSchema({ items: arrayOf({ type: 'integer' }), reason: STRING, tips: arrayOf(STRING) })
  ),
});

/** Asks the AI for outfits and keeps those that pass our own checks, which it cannot be trusted to follow. */
export async function styleOutfits(
  request: StylistRequest,
  feature: StylistFeature = 'outfitStylist'
): Promise<StyledOutfit[]> {
  const { outfits } = await requestJson<OutfitAnswer>(
    feature,
    ANSWER_SCHEMA,
    buildStylistMessages(request, OUTFITS_REQUESTED)
  );

  const itemById = new Map(request.wardrobe.map(item => [item.id, item]));
  const seen = request.recentOutfits.map(ids => ids.flatMap(id => itemById.get(id) ?? []));
  const accepted: StyledOutfit[] = [];
  const repeats: StyledOutfit[] = [];

  for (const { items: numbers, reason, tips } of outfits) {
    const items = findItems(numbers, request.wardrobe);
    if (!items || !isWearable(items) || !request.selectedItems.every(item => items.includes(item))) {
      continue;
    }
    const outfit = { items, reason, tips };
    const isNew = ![...seen, ...accepted.map(other => other.items)].some(other => isRepeat(items, other));
    (isNew ? accepted : repeats).push(outfit);
  }

  // A small wardrobe runs out of new outfits, and a repeat is better than nothing.
  const shown = accepted.length > 0 ? accepted : repeats;
  if (shown.length === 0) {
    throw new AIServiceError('bad_response', 'The AI did not return any complete outfits. Please try again.');
  }
  return shown.slice(0, OUTFITS_SHOWN);
}

/** Returns null if a number is not in the wardrobe, because the outfit was planned around that item. */
function findItems(numbers: number[], wardrobe: WardrobeItem[]): WardrobeItem[] | null {
  const items = [...new Set(numbers)].map(number => wardrobe[number - 1]);
  return items.every(Boolean) ? items : null;
}
