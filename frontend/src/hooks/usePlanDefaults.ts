import type { OutfitPlan } from '../utils/outfitPlan';
import { unitSystemOf } from '../utils/profileUnits';
import { useSavedProfile } from './useSavedProfile';

/** What an outfit plan starts with, from the user's profile. °F and no boldness until that has loaded. */
export function usePlanDefaults(): Pick<OutfitPlan, 'boldness' | 'temperatureUnit'> {
  const { profile } = useSavedProfile();
  return {
    boldness: profile.usualBoldness,
    temperatureUnit: unitSystemOf(profile) === 'metric' ? '°C' : '°F',
  };
}
