import type { OutfitPlan } from '../utils/outfitPlan';
import { unitSystemOf } from '../utils/profileUnits';
import { convertDegrees } from '../utils/temperature';
import { useHomeWeather } from './useHomeWeather';
import { useSavedProfile } from './useSavedProfile';

type PlanDefaults = Pick<OutfitPlan, 'boldness' | 'temperatureUnit' | 'degrees' | 'homeCity'>;

/** What an outfit plan starts with: the usual boldness, and the weather at home. °F and no answers until that has loaded. */
export function usePlanDefaults(): PlanDefaults {
  const { profile } = useSavedProfile();
  const { weather } = useHomeWeather();
  const temperatureUnit = unitSystemOf(profile) === 'metric' ? '°C' : '°F';
  return {
    boldness: profile.usualBoldness,
    temperatureUnit,
    degrees: weather && convertDegrees(weather.feelsLike, '°F', temperatureUnit),
    homeCity: weather?.city,
  };
}
