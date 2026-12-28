import { useQuery } from '@tanstack/react-query';
import type { UserProfile } from '../App';
import { apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';

/** The profile for pages that only read it. Empty until it has loaded. */
export function useSavedProfile(): { profile: UserProfile; loading: boolean } {
  const { data: profile = {}, isPending: loading } = useQuery({
    // Not the key of useProfile, whose forms must never start from an older copy
    queryKey: ['saved profile'],
    queryFn: () => readJson<UserProfile>(apiGet('/api/user/profile')),
  });
  return { profile, loading };
}
