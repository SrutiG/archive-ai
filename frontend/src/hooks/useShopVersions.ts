import { useCallback, useRef, useState } from 'react';
import { reportFailure } from '../utils/errorReports';
import { findShopVersions, type ShopVersion } from '../utils/shopVersions';

/** Shop listings that could be the user's piece. A new search replaces the last one. */
export function useShopVersions() {
  const [versions, setVersions] = useState<ShopVersion[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latestSearch = useRef(0);

  const search = useCallback(async (description: string, difference = '') => {
    const thisSearch = ++latestSearch.current;
    setIsSearching(true);
    setError(null);
    try {
      const found = await findShopVersions(description, difference);
      if (thisSearch === latestSearch.current) setVersions(found);
    } catch (failure) {
      if (thisSearch !== latestSearch.current) return;
      reportFailure('Could not search the shops for a piece', failure);
      setError("We couldn't search the shops. Please try again.");
    } finally {
      if (thisSearch === latestSearch.current) setIsSearching(false);
    }
  }, []);

  return { versions, isSearching, error, search };
}
