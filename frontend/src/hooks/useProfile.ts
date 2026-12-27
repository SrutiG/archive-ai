import { useQuery } from '@tanstack/react-query';
import type { UserProfile } from '../App';
import { apiGet, apiPost } from '../utils/api';
import { readJson } from '../utils/readJson';

/** A field that is left out keeps its saved value, so an emptied one is sent as null. */
const withClearedFields = (profile: UserProfile) =>
  Object.fromEntries(Object.entries(profile).map(([field, value]) => [field, value ?? null]));

export function useProfile() {
  const { data, isError, refetch } = useQuery({
    queryKey: ['profile'],
    queryFn: () => readJson<UserProfile>(apiGet('/api/user/profile')),
    // The form starts from this once, so it must not start from what was saved before the last change
    gcTime: 0,
  });

  /** Throws an error whose message can be shown. */
  const save = async (profile: UserProfile) => {
    const response = await apiPost('/api/user/profile', withClearedFields(profile));
    if (!response.ok) {
      const { error } = await response.json();
      throw new Error(error || 'Failed to update profile');
    }
  };

  return { profile: data, loadFailed: isError, reload: refetch, save };
}
