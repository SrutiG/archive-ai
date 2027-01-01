import { AIServiceError } from '../../aiClient';
import {
  breaksRule, type OutfitComparison, type OutfitFeedback, type SavedOutfit, type SeenOutfit, type StyleRule, type WardrobeItem, type WornPiece,
} from '../../domain';
import { hasLayersForCold, isWarmEnough } from '../../domain/coldWeather';
import type { HairDetails } from '../../domain/hair';
import { isCoolEnough } from '../../domain/hotWeather';
import { hasSameClothes, includesShoes, isRepeat, isWearable, layersPieceWornAlone, layersSkortOverPants } from '../../domain/outfitChecks';
import { restFavorites } from '../../domain/restedPieces';
import { log } from '../../shared/log';
import { takeOffClashingJewelry } from './clashingJewelry';
import { readBoldness } from './pieceKinds';
import { beltsCoatThatComesOff } from './coatBelts';
import { canBeWornLike, isAsBoldAs } from './waysToWear';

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
  /** The styles they picked on the profile, also named in `tastePicks`. */
  favoriteStyles?: string[];
  /** Missing when they have not said what their hair is like, and then outfits have no hair tip. */
  hair?: HairDetails;
  onlyLikesBlack: boolean;
  styleRules: StyleRule[];
  savedOutfits: SavedOutfit[];
  feedback: OutfitFeedback[];
  /** Oldest first. */
  comparisons: OutfitComparison[];
  /** Item ids of outfits the user saw lately, newest first. */
  recentOutfits: string[][];
  /** Newest first, and many more of them, to tell which ideas have become familiar. */
  seenOutfits: SeenOutfit[];
}

export interface GeneratedOutfit {
  items: WardrobeItem[];
  /** The pieces that are worn in another way than they were made for, such as back to front. */
  worn: WornPiece[];
  reason: string;
  tips: string[];
  /** How to wear the hair with this outfit. */
  hairTip?: string;
}

export interface OutfitSet {
  outfits: GeneratedOutfit[];
  /** The temperature in °F that the request asks for, whether the user picked it or wrote it. Null if it does not say. */
  fahrenheit: number | null;
}

export interface CheckedOutfitSet extends OutfitSet {
  /** What the AI suggested too, but the checks turned down or there was no room for. */
  leftOut: GeneratedOutfit[];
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

  async makeOutfits(brief: OutfitBrief): Promise<CheckedOutfitSet> {
    // Items chosen for this request win over a rule that keeps them apart.
    const styleRules = brief.styleRules.filter(rule => !breaksRule(brief.selectedItems, rule));
    // Only in the first try, so that a set that is not full yet can still use everything
    const wardrobe = restFavorites(brief.wardrobe, brief.seenOutfits, brief.selectedItems);
    const suggestion = await this.suggestOutfits({ ...brief, styleRules, wardrobe }, OUTFITS_REQUESTED, true);
    const { fahrenheit } = suggestion;
    const outfits = suggestion.outfits.map(outfit => takeOffClashingJewelry(outfit, { ...brief, styleRules }));
    let suggested = outfits;
    let shown = chooseOutfits(suggested, { ...brief, styleRules }, fahrenheit);

    if (shown.length < OUTFITS_SHOWN) {
      const more = await this.suggestMore({ ...brief, styleRules }, outfits, OUTFITS_SHOWN - shown.length);
      suggested = [...outfits, ...more];
      shown = chooseOutfits(suggested, { ...brief, styleRules }, fahrenheit);
      shown = addFamiliarOutfits(shown, { outfits: suggested, fahrenheit }, { ...brief, styleRules });
    }
    if (shown.length === 0) {
      throw new AIServiceError('bad_response', 'The AI did not return any complete outfits. Please try again.');
    }
    return { outfits: shown, fahrenheit, leftOut: suggested.filter(outfit => !shown.includes(outfit)) };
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
      return outfits.map(outfit => takeOffClashingJewelry(outfit, brief));
    } catch (error) {
      log.warn('Could not fill up a set of outfits', error);
      return [];
    }
  }
}

/** The outfits to show, best first. A small wardrobe runs out of new outfits and of layers, so repeats and ones that do not suit the weather come last. */
function chooseOutfits(suggested: GeneratedOutfit[], brief: OutfitBrief, fahrenheit: number | null): GeneratedOutfit[] {
  const seen = findOutfits(brief.recentOutfits, brief.wardrobe);
  const accepted: GeneratedOutfit[] = [];
  /** Repeats, and outfits with an idea that the piece cannot do or that gets in the way. */
  const lastResorts: GeneratedOutfit[] = [];
  for (const outfit of suggested.filter(({ items }) => meetsBrief(items, brief))) {
    // A piece worn in another way makes familiar clothes look new, but not the very same ones again
    const looksLikeRecent = outfit.worn.length > 0 ? hasSameClothes : isRepeat;
    const isNew =
      !seen.some(other => looksLikeRecent(outfit.items, other, brief.selectedItems)) &&
      !accepted.some(other => isRepeat(outfit.items, other.items, brief.selectedItems));
    (isNew && isPractical(outfit, brief.prompt, fahrenheit) ? accepted : lastResorts).push(outfit);
  }

  // The last ones are left out when there are more than fit
  const boldness = readBoldness(brief.prompt);
  if (boldness) accepted.sort((a, b) => Number(isAsBoldAs(boldness, b)) - Number(isAsBoldAs(boldness, a)));

  const isForWeather = (outfit: GeneratedOutfit) => suitsWeather(outfit, fahrenheit, brief);
  // A repeat is better than freezing or sweating, and both are better than nothing
  const best = [accepted.filter(isForWeather), lastResorts.filter(isForWeather), accepted, lastResorts].find(({ length }) => length > 0);
  return (best ?? []).slice(0, OUTFITS_SHOWN);
}

/**
 * Fills up a set with outfits that look like a recent one but change at least one piece of clothing, and are not one
 * that the person disliked. Few pieces may suit
 * the weather and the plan, and then a set of only new outfits has two or three.
 */
function addFamiliarOutfits(shown: GeneratedOutfit[], { outfits, fahrenheit }: OutfitSet, brief: OutfitBrief): GeneratedOutfit[] {
  const disliked = brief.feedback.filter(({ type }) => type === 'dislike').map(({ itemIds }) => itemIds);
  const avoided = findOutfits([...brief.recentOutfits, ...disliked], brief.wardrobe);
  const filled = [...shown];
  for (const outfit of outfits.filter(({ items }) => meetsBrief(items, brief))) {
    const isTooClose =
      avoided.some(other => hasSameClothes(outfit.items, other, brief.selectedItems)) ||
      filled.some(other => isRepeat(outfit.items, other.items, brief.selectedItems));
    if (!isTooClose && isPractical(outfit, brief.prompt, fahrenheit) && suitsWeather(outfit, fahrenheit, brief)) filled.push(outfit);
  }
  return filled.slice(0, OUTFITS_SHOWN);
}

function findOutfits(itemIds: string[][], wardrobe: WardrobeItem[]): WardrobeItem[][] {
  const itemById = new Map(wardrobe.map(item => [item.id, item]));
  return itemIds.map(ids => ids.flatMap(id => itemById.get(id) ?? []));
}

/** The AI also has ideas of its own, such as a narrow skirt pinned up or a belt over a puffer. */
const isPractical = ({ items, worn }: GeneratedOutfit, prompt: string | undefined, fahrenheit: number | null): boolean =>
  !beltsCoatThatComesOff({ items, worn }, { prompt, fahrenheit }) &&
  worn.every(({ itemId, how }) => items.every(item => item.id !== itemId || canBeWornLike({ how, item })));

function suitsWeather(outfit: GeneratedOutfit, fahrenheit: number | null, { selectedItems, wardrobe }: OutfitBrief): boolean {
  if (fahrenheit === null) return true;
  return (
    hasLayersForCold(outfit.items, fahrenheit) &&
    isWarmEnough(outfit, fahrenheit, wardrobe) &&
    isCoolEnough(outfit.items, fahrenheit, selectedItems)
  );
}

/** Whether a person can wear the outfit, and it has what they picked and nothing that they ruled out. */
function meetsBrief(items: WardrobeItem[], { wardrobe, selectedItems, styleRules }: OutfitBrief): boolean {
  // The wardrobe has no shoes when the person does not wear them
  if (!isWearable(items, includesShoes(wardrobe)) || !selectedItems.every(item => items.includes(item))) return false;
  if (styleRules.some(rule => breaksRule(items, rule))) return false;
  if (layersSkortOverPants(items) && !layersSkortOverPants(selectedItems)) return false;
  return !layersPieceWornAlone(items) || layersPieceWornAlone(selectedItems);
}
