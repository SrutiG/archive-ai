import { useCallback } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { apiDelete, apiGet, apiPut } from '../utils/api';
import { reportFailure } from '../utils/errorReports';
import { readJson } from '../utils/readJson';

export interface SuggestedPiece {
  label: string;
  drawing: string;
  item: Omit<WardrobeItem, 'id' | 'createdAt' | 'imageUrl'>;
}

export interface SuggestedKind {
  id: string;
  name: string;
  noun: string;
  example: string;
  pieces: SuggestedPiece[];
}

export interface Suggestions {
  reason?: 'basics' | 'cold' | 'hot' | 'extras';
  city?: string;
  kinds: SuggestedKind[];
}

const PATH = '/api/piece-suggestions';

async function send(request: Promise<Response>, failure: string): Promise<boolean> {
  try {
    const response = await request;
    if (!response.ok) {
      throw new Error(`${response.url} answered with status ${response.status}`);
    }
    return true;
  } catch (error) {
    reportFailure(failure, error);
    return false;
  }
}

/** Pieces that the user may own but has not added. Asks again when the wardrobe grows or shrinks. */
export function usePieceSuggestions(itemCount: number) {
  // The wardrobe works without them, so a failed load is not shown
  const { data: suggestions } = useQuery({
    queryKey: ['piece suggestions', itemCount],
    queryFn: () => readJson<Suggestions>(apiGet(PATH)),
    placeholderData: keepPreviousData,
    // Otherwise a card that was just dismissed would show for a moment on the next visit
    gcTime: 0,
  });

  /** Each of these returns whether it was saved. */
  const setNotOwned = useCallback((kindId: string, isNotOwned: boolean) => {
    const path = `${PATH}/not-owned/${kindId}`;
    return send(isNotOwned ? apiPut(path) : apiDelete(path), 'Could not save that a piece is not owned');
  }, []);
  const setDismissed = useCallback((isDismissed: boolean) => {
    const path = `${PATH}/dismissal`;
    return send(isDismissed ? apiPut(path) : apiDelete(path), 'Could not save that suggestions were dismissed');
  }, []);

  return { suggestions, setNotOwned, setDismissed };
}
