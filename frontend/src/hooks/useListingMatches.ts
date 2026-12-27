import { useCallback, useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiGet, apiPost } from '../utils/api';

export interface ListingMatch {
  itemId: string;
  listing: { title: string; brand?: string; imageUrl: string; productUrl: string };
}

interface SearchOutcome {
  matches: ListingMatch[];
  itemsLeft: number;
}

export type AnswerOutcome = { item: WardrobeItem; filled: string[] } | 'already answered' | 'failed';

async function searchForListings(): Promise<SearchOutcome> {
  const response = await apiPost('/api/listing-matches/search');
  if (!response.ok) {
    throw new Error(`Looking for listings failed with status ${response.status}`);
  }
  return response.json();
}

/**
 * A search takes up to two minutes and costs money. Someone who leaves the page and comes back joins the
 * search that is still running instead of paying for a second one.
 */
let runningSearch: { userId: string; outcome: Promise<SearchOutcome> } | null = null;

function startOrJoinSearch(userId: string): Promise<SearchOutcome> {
  if (runningSearch?.userId !== userId) {
    const outcome = searchForListings().finally(() => {
      if (runningSearch?.outcome === outcome) {
        runningSearch = null;
      }
    });
    runningSearch = { userId, outcome };
  }
  return runningSearch.outcome;
}

/** Shop listings that may be the user's items, waiting for a yes or no. Only `search` costs money. */
export function useListingMatches(userId: string | undefined) {
  /** Null until they load, and if they cannot be loaded. */
  const [matches, setMatches] = useState<ListingMatch[] | null>(null);
  /** Null until a search says how many items were never looked up. */
  const [itemsLeft, setItemsLeft] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);

  const search = useCallback(async () => {
    if (!userId) return;

    setSearching(true);
    setSearchFailed(false);
    try {
      const outcome = await startOrJoinSearch(userId);
      setMatches(outcome.matches);
      setItemsLeft(outcome.itemsLeft);
    } catch (error) {
      console.error('Could not look for listings:', error);
      setSearchFailed(true);
    } finally {
      setSearching(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    const load = async () => {
      try {
        const response = await apiGet('/api/listing-matches');
        if (!response.ok) {
          throw new Error(`Loading listings failed with status ${response.status}`);
        }
        setMatches(await response.json());
      } catch (error) {
        console.error('Could not load the listings waiting for an answer:', error);
      }
    };
    load();
    if (runningSearch?.userId === userId) {
      search();
    }
  }, [userId, search]);

  const answer = useCallback(async (itemId: string, isMatch: boolean): Promise<AnswerOutcome> => {
    const forget = () => setMatches(current => current?.filter(match => match.itemId !== itemId) ?? null);
    try {
      const response = await apiPost(`/api/listing-matches/${itemId}`, { isMatch });
      if (response.status === 404) {
        forget();
        return 'already answered';
      }
      if (!response.ok) {
        throw new Error(`Answering failed with status ${response.status}`);
      }
      const saved: { item: WardrobeItem; filled: string[] } = await response.json();
      forget();
      return saved;
    } catch (error) {
      console.error('Could not save the answer about a listing:', error);
      return 'failed';
    }
  }, []);

  return { matches, itemsLeft, searching, searchFailed, search, answer };
}
