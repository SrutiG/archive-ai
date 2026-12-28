import { useHomeWeather } from './useHomeWeather';
import { useSavedProfile } from './useSavedProfile';

/** Why a plan cannot start from the weather at home. Undefined when it can, and until that is known. */
export function useMissingWeather(): 'no city' | 'not loaded' | undefined {
  const { weather, loading: weatherLoading } = useHomeWeather();
  const { profile, loading: profileLoading } = useSavedProfile();
  if (weather || weatherLoading || profileLoading) return undefined;
  return profile.city ? 'not loaded' : 'no city';
}
