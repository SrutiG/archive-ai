import { useCallback, useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiGet, apiPost } from '../utils/api';

export interface ListingMatch {
  itemId: string;
  listing: { title: string; brand?: string; imageUrl: string; productUrl: string };
}

export type AnswerOutcome = { item: WardrobeItem; filled: string[] } | 'already answered' | 'failed';

/** Shop listings that may be the user's items, waiting for a yes or no. The server finds them in the background. */
export function useListingMatches(userId: string | undefined) {
  const [matches, setMatches] = useState<ListingMatch[]>([]);

  useEffect(() => {
    if (!userId) return;

    const load = async () => {
      try {
        const response = await apiGet('/api/listing-matches');
        if (!response.ok) {
          throw new Error(`Loading matches failed with status ${response.status}`);
        }
        setMatches(await response.json());
      } catch (error) {
        // The wardrobe works without them, and the next visit tries again
        console.error('Could not load the matches waiting for an answer:', error);
      }
    };
    load();
  }, [userId]);

  const answer = useCallback(async (itemId: string, isMatch: boolean): Promise<AnswerOutcome> => {
    const forget = () => setMatches(current => current.filter(match => match.itemId !== itemId));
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
      console.error('Could not save the answer about a match:', error);
      return 'failed';
    }
  }, []);

  return { matches, answer };
}
