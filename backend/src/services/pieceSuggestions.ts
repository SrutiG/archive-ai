import * as db from '../database';
import {
  isPieceKind,
  KINDS_BY_REASON,
  type PieceKind,
  type PieceStyle,
  type SuggestionReason,
  type WardrobeColorOption,
  type WardrobeItem,
} from '../domain';
import { formatQuickEntryTitle } from '../domain/titles';
import { log } from '../shared/log';
import { RequestError } from '../shared/requestError';
import { inferSubCategory } from '../wardrobeSubcategories';
import { getWeather, type CityWeather } from './weather';

const MAX_KINDS = 4;
const HIDDEN_AFTER_DISMISSAL_MS = 30 * 24 * 60 * 60 * 1000;

/** In °F. */
const COLD_BELOW = 50;
const HOT_ABOVE = 75;

/** What to suggest when the wardrobe has fewer colors than there are styles. */
const USUAL_COLORS: WardrobeColorOption[] = ['black', 'white', 'gray'];
const METALS: WardrobeColorOption[] = ['silver', 'gold'];
/** Jewelry and prints have these, so they say little about the color of a scarf. */
const NOT_FOR_CLOTHES: WardrobeColorOption[] = [...METALS, 'metallic', 'multicolor', 'other'];

interface SuggestedPiece {
  label: string;
  drawing: string;
  /** Ready to be added, without looking anything up. */
  item: Pick<WardrobeItem, 'title' | 'category' | 'colors'> & Partial<WardrobeItem>;
}

interface PieceSuggestions {
  /** Missing when there is nothing to suggest. */
  reason?: SuggestionReason;
  /** The city whose weather is the reason. */
  city?: string;
  kinds: Array<Pick<PieceKind, 'id' | 'name' | 'noun' | 'example'> & { pieces: SuggestedPiece[] }>;
}

const NOTHING: PieceSuggestions = { kinds: [] };

/** Pieces that the user may own but has not added: the basics first, then what the weather calls for, then the rest. */
export async function suggestPieces(userId: string): Promise<PieceSuggestions> {
  const [items, notOwnedKinds, dismissedAt] = await Promise.all([
    db.getItemsByUser(userId),
    db.getNotOwnedKinds(userId),
    db.getSuggestionsDismissedAt(userId),
  ]);
  // An empty wardrobe already invites the user to add a first item
  if (items.length === 0 || (dismissedAt && Date.now() - Date.parse(dismissedAt) < HIDDEN_AFTER_DISMISSAL_MS)) {
    return NOTHING;
  }

  const missingFor = (reason: SuggestionReason) =>
    KINDS_BY_REASON[reason].filter(kind => !notOwnedKinds.has(kind.id) && !items.some(item => isOfKind(item, kind)));
  const suggest = (reason: SuggestionReason, city?: string): PieceSuggestions => ({
    reason,
    city,
    kinds: missingFor(reason).slice(0, MAX_KINDS).map(kind => toSuggestedKind(kind, items)),
  });

  if (missingFor('basics').length > 0) {
    return suggest('basics');
  }
  const weather = await getWeatherAtHome(userId);
  const weatherReason = weather && reasonInWeather(weather);
  if (weatherReason && missingFor(weatherReason).length > 0) {
    return suggest(weatherReason, weather.city);
  }
  return missingFor('extras').length > 0 ? suggest('extras') : NOTHING;
}

/** Remembers that the user owns none, so that they are not asked again. */
export async function markNotOwned(userId: string, kind: string): Promise<void> {
  if (!isPieceKind(kind)) {
    throw new RequestError(404, 'We do not suggest that kind of piece.');
  }
  await db.saveNotOwnedKind(userId, kind);
}

export async function unmarkNotOwned(userId: string, kind: string): Promise<void> {
  await db.deleteNotOwnedKind(userId, kind);
}

/** Hides all suggestions for a while. */
export async function dismissSuggestions(userId: string): Promise<void> {
  await db.setSuggestionsDismissedAt(userId, new Date().toISOString());
}

export async function restoreSuggestions(userId: string): Promise<void> {
  await db.setSuggestionsDismissedAt(userId, null);
}

/** Null without a city, and also when the weather cannot be loaded, because the other suggestions still help. */
async function getWeatherAtHome(userId: string): Promise<CityWeather | null> {
  const city = (await db.getProfile(userId))?.city;
  if (!city) {
    return null;
  }
  return getWeather(city).catch(error => {
    log.warn('Could not load the weather for suggestions', error);
    return null;
  });
}

function reasonInWeather({ feelsLike }: CityWeather): 'cold' | 'hot' | undefined {
  if (feelsLike < COLD_BELOW) {
    return 'cold';
  }
  return feelsLike > HOT_ABOVE ? 'hot' : undefined;
}

/** Reads the title too, because an older item can be saved under a broader type, such as a beanie under Hat. */
function isOfKind({ category, subCategory, title }: WardrobeItem, kind: PieceKind): boolean {
  if (category !== kind.category) {
    return false;
  }
  const types = [subCategory, inferSubCategory(category, title)];
  return !kind.subCategories || kind.subCategories.some(type => types.includes(type));
}

function toSuggestedKind(kind: PieceKind, items: WardrobeItem[]): PieceSuggestions['kinds'][number] {
  const { id, name, noun, example, styles } = kind;
  const colors = kind.comesInMetal
    ? mostWorn(items, METALS)
    : [...new Set([...mostWorn(items).filter(color => !NOT_FOR_CLOTHES.includes(color)), ...USUAL_COLORS])];
  return { id, name, noun, example, pieces: styles.map(style => toSuggestedPiece(kind, style, colors)) };
}

function toSuggestedPiece(kind: PieceKind, style: PieceStyle, colors: WardrobeColorOption[]): SuggestedPiece {
  const color = colors[style.colorRank ?? 0];
  return {
    label: capitalize(`${color.replace('-', ' ')} ${style.shortName ?? style.name}`),
    drawing: style.drawing,
    item: {
      title: formatQuickEntryTitle(`${color.replace('-', ' ')} ${style.name}`),
      category: kind.category,
      subCategory: kind.subCategories?.[0],
      colors: [color],
      pattern: 'solid',
      ...style.details,
    },
  };
}

/** The colors of the wardrobe, most common first. With `choices`, only those, even if the wardrobe has none. */
function mostWorn(items: WardrobeItem[], choices: WardrobeColorOption[] = []): WardrobeColorOption[] {
  const counts = new Map<WardrobeColorOption, number>(choices.map(color => [color, 0]));
  for (const color of items.flatMap(item => item.colors ?? [])) {
    if (choices.length === 0 || choices.includes(color)) {
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  }
  return [...counts].sort(([, a], [, b]) => b - a).map(([color]) => color);
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
