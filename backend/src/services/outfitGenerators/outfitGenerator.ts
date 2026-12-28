import { AIServiceError } from '../../aiClient';
import {
  breaksRule, type OutfitComparison, type OutfitFeedback, type SavedOutfit, type StyleRule, type WardrobeItem,
} from '../../domain';
import { includesShoes, isRepeat, isWearable, layersPieceWornAlone } from '../../domain/outfitChecks';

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
  reason: string;
  tips: string[];
}

export const OUTFITS_SHOWN = 5;

/** One spare, because the checks below may turn an outfit down. */
const OUTFITS_REQUESTED = OUTFITS_SHOWN + 1;

/**
 * One way of making outfits. A strategy only suggests them. The checks here are the same for all, so
 * the app never shows an outfit that cannot be worn, whichever strategy it uses.
 */
export abstract class OutfitGenerator {
  /** The AI model it uses, for the test bench report. */
  abstract readonly model: string;

  /** May suggest outfits that break the rules or repeat earlier ones. */
  protected abstract suggestOutfits(brief: OutfitBrief, count: number): Promise<GeneratedOutfit[]>;

  async makeOutfits(brief: OutfitBrief): Promise<GeneratedOutfit[]> {
    const itemById = new Map(brief.wardrobe.map(item => [item.id, item]));
    const seen = brief.recentOutfits.map(ids => ids.flatMap(id => itemById.get(id) ?? []));
    // Items chosen for this request win over a rule that keeps them apart.
    const rules = brief.styleRules.filter(rule => !breaksRule(brief.selectedItems, rule));
    // The wardrobe has none when the person does not wear them
    const needsShoes = includesShoes(brief.wardrobe);
    const mayLayerAnything = layersPieceWornAlone(brief.selectedItems);
    const accepted: GeneratedOutfit[] = [];
    const repeats: GeneratedOutfit[] = [];

    for (const outfit of await this.suggestOutfits({ ...brief, styleRules: rules }, OUTFITS_REQUESTED)) {
      const { items } = outfit;
      if (!isWearable(items, needsShoes) || !brief.selectedItems.every(item => items.includes(item))) {
        continue;
      }
      if (rules.some(rule => breaksRule(items, rule)) || (!mayLayerAnything && layersPieceWornAlone(items))) {
        continue;
      }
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
}
