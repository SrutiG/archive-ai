import type { WardrobeItem, WardrobeSeasonOption } from '../App';

interface Weather {
  value: string;
  label: string;
  seasons: WardrobeSeasonOption[];
  warmth: NonNullable<WardrobeItem['warmth']>;
}

/** People know when they wear a piece, not how warm it is. From hot to cold. */
export const WEATHERS: Weather[] = [
  { value: 'hot', label: 'Hot days', seasons: ['summer'], warmth: 'lightweight' },
  { value: 'mild', label: 'Mild days', seasons: ['spring', 'fall'], warmth: 'medium' },
  { value: 'cold', label: 'Cold days', seasons: ['winter'], warmth: 'warm' },
];

/** What the days that someone wears a piece on say about it. A piece that is fine on a hot day cannot be warm. */
export function toWeatherChange(pickedValues: string[]): Pick<WardrobeItem, 'warmth' | 'seasons'> {
  const picked = WEATHERS.filter(({ value }) => pickedValues.includes(value));
  const isForAnyWeather = picked.length === WEATHERS.length;
  return {
    warmth: picked[0]?.warmth,
    seasons: isForAnyWeather ? ['all-season'] : picked.flatMap(({ seasons }) => seasons),
  };
}
