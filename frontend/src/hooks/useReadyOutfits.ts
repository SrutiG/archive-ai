import type { WardrobeItem } from '../App';
import { outfitLasts } from '../utils/outfitComfort';
import { findOutfitPieces, type OutfitPiece } from '../utils/outfitPieces';
import type { OutfitPlan } from '../utils/outfitPlan';
import { suitsTemperature } from '../utils/outfitWeather';
import { formatDegrees, toFahrenheit } from '../utils/temperature';
import { useHairAndMakeupCheck } from './useHairAndMakeupCheck';
import { useHomeWeather, type HomeWeather } from './useHomeWeather';
import type { SavedOutfit } from './useSavedOutfits';

interface ReadyOutfit {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
}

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

  const isReady = ({ outfit, pieces }: ReadyOutfit): boolean => {
    const owned = pieces.flatMap(({ item }) => item ?? []);
    return (
      owned.length === pieces.length &&
      (!noHairOrMakeup || outfit.worksWithoutHairOrMakeup === true) &&
      (!neededComfort || outfitLasts(owned, neededComfort)) &&
      (!temperature || suitsTemperature(owned, temperature.fahrenheit))
    );
  };
  const ready = loading || !isAsked ? [] : outfits.map(outfit => ({ outfit, pieces: findOutfitPieces(outfit, items) })).filter(isReady);
  return { ...check, ready, temperatureLabel: temperature?.label };
}
