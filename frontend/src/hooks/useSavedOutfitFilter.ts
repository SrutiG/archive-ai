import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { countValues, matchesSearch, searchableText } from '../utils/filterItems';
import { DRESSINESS_ORDER, findDressiness } from '../utils/outfitDressiness';
import { meetsNeeds, type OutfitNeeds } from '../utils/outfitNeeds';
import { findOutfitPieces, ownedItems, type OutfitWithPieces } from '../utils/outfitPieces';
import { useHairAndMakeupCheck } from './useHairAndMakeupCheck';
import { useHomeWeather } from './useHomeWeather';
import type { SavedOutfit } from './useSavedOutfits';

/** An empty string means that anything goes. */
export interface SavedOutfitFilter {
  search: string;
  dressiness: string;
  /** What is worn on the legs, such as Skirt. */
  bottoms: string;
  forWeather: boolean;
  forHours: boolean;
  noHairOrMakeup: boolean;
}

export interface SortedOutfit extends OutfitWithPieces {
  dressiness: string;
}

const NO_FILTER: SavedOutfitFilter = {
  search: '',
  dressiness: '',
  bottoms: '',
  forWeather: false,
  forHours: false,
  noHairOrMakeup: false,
};

function bottomsOf({ pieces }: OutfitWithPieces): string[] {
  const kinds = ownedItems(pieces).flatMap(({ category, subCategory }) => {
    if (category === 'Dresses') return category;
    return category === 'Bottoms' && subCategory ? subCategory : [];
  });
  return [...new Set(kinds)];
}

function matchesText({ outfit, pieces }: OutfitWithPieces, search: string): boolean {
  const pieceText = pieces.map(({ item, title }) => (item ? searchableText(item) : title));
  return matchesSearch([outfit.prompt, ...pieceText].join(' '), search);
}

/** The saved outfits by how dressy they are, and what the user is looking for in them. */
export function useSavedOutfitFilter(outfits: SavedOutfit[], items: WardrobeItem[]) {
  const [chosen, setFilter] = useState(NO_FILTER);
  const { weather } = useHomeWeather();
  const { isChecking, checkFailed } = useHairAndMakeupCheck(outfits, chosen.noHairOrMakeup);

  const all: SortedOutfit[] = outfits.map(outfit => {
    const pieces = findOutfitPieces(outfit, items);
    return { outfit, pieces, dressiness: findDressiness({ outfit, pieces }) };
  });
  // The last outfit of the chosen group may have been deleted
  const hasDressiness = all.some(({ dressiness }) => dressiness === chosen.dressiness);
  const filter = hasDressiness ? chosen : { ...chosen, dressiness: '' };
  const { search, dressiness, bottoms, forWeather, forHours, noHairOrMakeup } = filter;

  const needs: OutfitNeeds = {
    comfort: forHours ? 'few-hours' : undefined,
    noHairOrMakeup,
    fahrenheit: forWeather ? weather?.feelsLike : undefined,
  };
  const isAsked = forWeather || forHours || noHairOrMakeup;
  const fitting = all.filter(outfit => matchesText(outfit, search) && (!isAsked || meetsNeeds(outfit, needs)));
  const found = fitting.filter(outfit => !bottoms || bottomsOf(outfit).includes(bottoms));
  const isShown = (outfit: SortedOutfit) => !dressiness || outfit.dressiness === dressiness;

  return {
    filter,
    changeFilter: (changes: Partial<SavedOutfitFilter>) => setFilter({ ...filter, ...changes }),
    clearFilter: () => setFilter({ ...NO_FILTER, dressiness }),
    shown: found.filter(isShown),
    /** How many outfits each group has with the other filters. */
    dressinessCounts: DRESSINESS_ORDER.filter(value => all.some(outfit => outfit.dressiness === value)).map(value => ({
      value,
      count: found.filter(outfit => outfit.dressiness === value).length,
    })),
    bottomsCounts: countValues(fitting.filter(isShown), bottomsOf),
    weather,
    /** Nothing passes this filter until the user has said how long their clothes are comfortable. */
    knowsComfort: all.some(outfit => meetsNeeds(outfit, { comfort: 'few-hours' })),
    isChecking,
    checkFailed,
  };
}
