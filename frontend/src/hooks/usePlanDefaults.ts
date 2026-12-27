import { useQuery } from '@tanstack/react-query';
import type { UserProfile } from '../App';
import { apiGet } from '../utils/api';
import type { OutfitPlan } from '../utils/outfitPlan';
import { unitSystemOf } from '../utils/profileUnits';
import { readJson } from '../utils/readJson';

/** What an outfit plan starts with, from the user's profile. °F and no boldness until that has loaded. */
export function usePlanDefaults(): Pick<OutfitPlan, 'boldness' | 'temperatureUnit'> {
  const { data: profile = {} } = useQuery({
    // Not the key of useProfile, whose forms must never start from an older copy
    queryKey: ['plan defaults'],
    queryFn: () => readJson<UserProfile>(apiGet('/api/user/profile')),
  });
  return {
    boldness: profile.usualBoldness,
    temperatureUnit: unitSystemOf(profile) === 'metric' ? '°C' : '°F',
  };
}
