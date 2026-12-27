import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { apiGet, apiPost } from '../utils/api';
import { readJson } from '../utils/readJson';
import { reportFailure } from '../utils/errorReports';

export interface ListingMatch {
  itemId: string;
  listing: { title: string; brand?: string; imageUrl: string; productUrl: string };
}

const MATCHES = ['listing matches'];
const NO_MATCHES: ListingMatch[] = [];

export type AnswerOutcome = { item: WardrobeItem; filled: string[] } | 'already answered' | 'failed';

/** Shop listings that may be the user's items, waiting for a yes or no. The server finds them in the background. */
export function useListingMatches() {
  const queryClient = useQueryClient();
  // The wardrobe works without them, so a failed load is not shown, and the next visit tries again
  const { data: matches = NO_MATCHES } = useQuery({
    queryKey: MATCHES,
    queryFn: () => readJson<ListingMatch[]>(apiGet('/api/listing-matches')),
  });

  const answer = useCallback(async (itemId: string, isMatch: boolean): Promise<AnswerOutcome> => {
    const forget = () =>
      queryClient.setQueryData<ListingMatch[]>(MATCHES, matches => matches?.filter(match => match.itemId !== itemId));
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
      reportFailure('Could not save the answer about a match', error);
      return 'failed';
    }
  }, [queryClient]);

  return { matches, answer };
}
