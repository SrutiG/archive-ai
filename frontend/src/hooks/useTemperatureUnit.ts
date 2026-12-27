import { useQuery } from '@tanstack/react-query';
import type { UserProfile } from '../App';
import { apiGet } from '../utils/api';
import { unitSystemOf } from '../utils/profileUnits';
import { readJson } from '../utils/readJson';
import type { TemperatureUnit } from '../utils/temperature';

/** The unit that goes with the measurements in the user's profile. °F until that has loaded. */
export function useTemperatureUnit(): TemperatureUnit {
  const { data: profile } = useQuery({
    // Not the key of useProfile, whose form must never start from an older copy
    queryKey: ['temperature unit'],
    queryFn: () => readJson<UserProfile>(apiGet('/api/user/profile')),
  });
  return profile && unitSystemOf(profile) === 'metric' ? '°C' : '°F';
}
