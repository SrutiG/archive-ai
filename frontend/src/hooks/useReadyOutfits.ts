import type { WardrobeItem } from '../App';
import { meetsNeeds, type OutfitNeeds } from '../utils/outfitNeeds';
import { findOutfitPieces } from '../utils/outfitPieces';
import type { OutfitPlan } from '../utils/outfitPlan';
import { formatDegrees, toFahrenheit } from '../utils/temperature';
import { useHairAndMakeupCheck } from './useHairAndMakeupCheck';
import { useHomeWeather, type HomeWeather } from './useHomeWeather';
import type { SavedOutfit } from './useSavedOutfits';

/** The plan's temperature, or else the weather at home. */
function findTemperature({ degrees, temperatureUnit }: OutfitPlan, weather?: HomeWeather) {
  if (degrees !== undefined) {
    return { fahrenheit: toFahrenheit(degrees, temperatureUnit), label: `${degrees}${temperatureUnit}` };
  }
  return weather && { fahrenheit: weather.feelsLike, label: `${formatDegrees(weather.feelsLike, temperatureUnit)} in ${weather.city}` };
}

/**
 * Saved outfits that stay comfortable for as long as the plan asks, work without hair or makeup if there is
 * no time for it, and suit the weather. None when the plan asks for neither.
 */
export function useReadyOutfits(plan: OutfitPlan, outfits: SavedOutfit[], items: WardrobeItem[]) {
  const { weather, loading } = useHomeWeather();
  const temperature = findTemperature(plan, weather);
  const { comfort, noHairOrMakeup } = plan;
  const neededComfort = comfort === 'all-day' || comfort === 'few-hours' ? comfort : undefined;
  const isAsked = noHairOrMakeup || neededComfort !== undefined;
  const check = useHairAndMakeupCheck(outfits, noHairOrMakeup);

  const needs: OutfitNeeds = { comfort: neededComfort, noHairOrMakeup, fahrenheit: temperature?.fahrenheit };
  const withPieces = outfits.map(outfit => ({ outfit, pieces: findOutfitPieces(outfit, items) }));
  const ready = loading || !isAsked ? [] : withPieces.filter(outfit => meetsNeeds(outfit, needs));
  return { ...check, ready, temperatureLabel: temperature?.label };
}
