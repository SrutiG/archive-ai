import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../utils/api';
import { readJson } from '../utils/readJson';

export interface OutfitTries {
  maxClicks: number;
  remaining: number;
}

/** How many more times the user can generate outfits today. `tries` is undefined if that could not be loaded. */
export function useOutfitTries() {
  const { data, isPending, refetch } = useQuery({
    queryKey: ['outfit tries'],
    queryFn: () => readJson<OutfitTries>(apiGet('/api/outfits/status')),
  });
  return { tries: data, loading: isPending, reload: refetch };
}
