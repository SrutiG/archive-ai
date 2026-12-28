import { useQuery } from '@tanstack/react-query';
import { findShopVersions } from '../utils/shopVersions';

const HOUR_MS = 60 * 60 * 1000;

interface ShopSearch {
  description: string;
  /** What the versions shown so far had wrong. */
  difference?: string;
  enabled: boolean;
}

/** Shop listings that could be the user's piece. Each search costs money, so its answer is kept. */
export function useShopVersions({ description, difference = '', enabled }: ShopSearch) {
  const { data: versions, isFetching, isError } = useQuery({
    queryKey: ['shop versions', description, difference],
    queryFn: () => findShopVersions(description, difference),
    enabled,
    staleTime: HOUR_MS,
    gcTime: HOUR_MS,
  });
  return { versions, isSearching: isFetching, searchFailed: isError };
}
