import type { WardrobeItem } from '../App';
import { meetsNeeds, type OutfitNeeds } from '../utils/outfitNeeds';
import { findOutfitPieces } from '../utils/outfitPieces';
import type { OutfitPlan } from '../utils/outfitPlan';
import { toFahrenheit } from '../utils/temperature';
import { useHomeWeather } from './useHomeWeather';
import type { SavedOutfit } from './useSavedOutfits';

function findTemperature({ degrees, temperatureUnit, homeCity }: OutfitPlan) {
  if (degrees === undefined) return undefined;
  const label = `${degrees}${temperatureUnit}`;
  return { fahrenheit: toFahrenheit(degrees, temperatureUnit), label: homeCity ? `${label} in ${homeCity}` : label };
}

/**
 * Saved outfits that stay comfortable for as long as the plan asks, and suit the weather. None when the
 * plan does not ask for comfort.
 */
export function useReadyOutfits(plan: OutfitPlan, outfits: SavedOutfit[], items: WardrobeItem[]) {
  // The plan has no temperature until the weather at home is known
  const { loading } = useHomeWeather();
  const temperature = findTemperature(plan);
  const { comfort } = plan;
  const neededComfort = comfort === 'all-day' || comfort === 'few-hours' ? comfort : undefined;

  const needs: OutfitNeeds = { comfort: neededComfort, fahrenheit: temperature?.fahrenheit };
  const withPieces = outfits.map(outfit => ({ outfit, pieces: findOutfitPieces(outfit, items) }));
  const ready = loading || !neededComfort ? [] : withPieces.filter(outfit => meetsNeeds(outfit, needs));
  return { ready, temperatureLabel: temperature?.label };
}
