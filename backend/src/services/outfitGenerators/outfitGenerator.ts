import { AIServiceError } from '../../aiClient';
import {
  breaksRule, type OutfitComparison, type OutfitFeedback, type SavedOutfit, type StyleRule, type WardrobeItem, type WornPiece,
} from '../../domain';
import { hasLayersForCold } from '../../domain/coldWeather';
import { hasSameClothes, includesShoes, isRepeat, isWearable, layersPieceWornAlone } from '../../domain/outfitChecks';
import { log } from '../../shared/log';

/** Everything a generator may use to make outfits for one person. */
export interface OutfitBrief {
  wardrobe: WardrobeItem[];
  /** What the user typed, such as the weather or the occasion. */
  prompt?: string;
  /** Items that every outfit must include. */
  selectedItems: WardrobeItem[];
  stylePreferences?: string;
  /** What the user picked about their taste, a line each. */
  tastePicks: string[];
  styleRules: StyleRule[];
  savedOutfits: SavedOutfit[];
  feedback: OutfitFeedback[];
  /** Oldest first. */
  comparisons: OutfitComparison[];
  /** Item ids of outfits the user saw lately, newest first. */
  recentOutfits: string[][];
}

export interface GeneratedOutfit {
  items: WardrobeItem[];
  /** The pieces that are worn in another way than they were made for, such as back to front. */
  worn: WornPiece[];
  reason: string;
  tips: string[];
}

export interface OutfitSet {
  outfits: GeneratedOutfit[];
  /** The temperature in °F that the request asks for, whether the user picked it or wrote it. Null if it does not say. */
  fahrenheit: number | null;
}

export const OUTFITS_SHOWN = 5;

/** One spare, because the checks below may turn an outfit down. */
const OUTFITS_REQUESTED = OUTFITS_SHOWN + 1;

/** More than in the first try, because the easy combinations are gone. */
const SPARES_IN_SECOND_TRY = 2;

/**
 * One way of making outfits. A strategy only suggests them. The checks here are the same for all, so
 * the app never shows an outfit that cannot be worn, whichever strategy it uses.
 */
export abstract class OutfitGenerator {
  /** The AI model it uses, for the test bench report. */
  abstract readonly model: string;

  /** May suggest outfits that break the rules or repeat earlier ones. `isFirstTry` is false when it fills up a set. */
  protected abstract suggestOutfits(brief: OutfitBrief, count: number, isFirstTry: boolean): Promise<OutfitSet>;

  async makeOutfits(brief: OutfitBrief): Promise<OutfitSet> {
    // Items chosen for this request win over a rule that keeps them apart.
    const styleRules = brief.styleRules.filter(rule => !breaksRule(brief.selectedItems, rule));
    const { outfits, fahrenheit } = await this.suggestOutfits({ ...brief, styleRules }, OUTFITS_REQUESTED, true);
    let shown = chooseOutfits(outfits, { ...brief, styleRules }, fahrenheit);

    if (shown.length < OUTFITS_SHOWN) {
      const more = await this.suggestMore({ ...brief, styleRules }, outfits, OUTFITS_SHOWN - shown.length);
      shown = chooseOutfits([...outfits, ...more], { ...brief, styleRules }, fahrenheit);
    }
    if (shown.length === 0) {
      throw new AIServiceError('bad_response', 'The AI did not return any complete outfits. Please try again.');
    }
    return { outfits: shown, fahrenheit };
  }

  /** Asks once more, because the AI does not notice when a new outfit is nearly the same as an earlier one. */
  private async suggestMore(brief: OutfitBrief, tried: GeneratedOutfit[], missing: number): Promise<GeneratedOutfit[]> {
    const triedIds = tried.map(({ items }) => items.map(({ id }) => id));
    try {
      const { outfits } = await this.suggestOutfits(
        { ...brief, recentOutfits: [...triedIds, ...brief.recentOutfits] },
        missing + SPARES_IN_SECOND_TRY,
        false
      );
      return outfits;
    } catch (error) {
      log.warn('Could not fill up a set of outfits', error);
      return [];
    }
  }
}

/** The outfits to show, best first. A small wardrobe runs out of new outfits and of layers, so repeats and lighter ones come last. */
function chooseOutfits(suggested: GeneratedOutfit[], brief: OutfitBrief, fahrenheit: number | null): GeneratedOutfit[] {
  const itemById = new Map(brief.wardrobe.map(item => [item.id, item]));
  const seen = brief.recentOutfits.map(ids => ids.flatMap(id => itemById.get(id) ?? []));
  const accepted: GeneratedOutfit[] = [];
  const repeats: GeneratedOutfit[] = [];
  for (const outfit of suggested.filter(({ items }) => meetsBrief(items, brief))) {
    // A piece worn in another way makes familiar clothes look new, but not the very same ones again
    const looksLikeRecent = outfit.worn.length > 0 ? hasSameClothes : isRepeat;
    const isNew =
      !seen.some(other => looksLikeRecent(outfit.items, other, brief.selectedItems)) &&
      !accepted.some(other => isRepeat(outfit.items, other.items, brief.selectedItems));
    (isNew ? accepted : repeats).push(outfit);
  }

  const isWarmEnough = ({ items }: GeneratedOutfit) => fahrenheit === null || hasLayersForCold(items, fahrenheit);
  // A repeat is better than freezing, and both are better than nothing
  const best = [accepted.filter(isWarmEnough), repeats.filter(isWarmEnough), accepted, repeats].find(({ length }) => length > 0);
  return (best ?? []).slice(0, OUTFITS_SHOWN);
}

/** Whether a person can wear the outfit, and it has what they picked and nothing that they ruled out. */
function meetsBrief(items: WardrobeItem[], { wardrobe, selectedItems, styleRules }: OutfitBrief): boolean {
  // The wardrobe has no shoes when the person does not wear them
  if (!isWearable(items, includesShoes(wardrobe)) || !selectedItems.every(item => items.includes(item))) return false;
  if (styleRules.some(rule => breaksRule(items, rule))) return false;
  return !layersPieceWornAlone(items) || layersPieceWornAlone(selectedItems);
}
