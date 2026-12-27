import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost, apiPut } from '../utils/api';
import { reportFailure } from '../utils/errorReports';

export type ComparisonChoice = 'left' | 'right' | 'tie';

export interface OpenComparison {
  id: string;
  prompt: string;
  /** Item ids. Null if this strategy made no outfits for the request. */
  left: string[] | null;
  right: string[] | null;
  outfitNumber: number;
  outfitCount: number;
}

export interface ComparisonProgress {
  /** Counts requests. Each has several outfits to judge. */
  total: number;
  judged: number;
  open?: OpenComparison;
  results?: { stylist: number; strongStylist: number; tie: number };
}

const BASE = '/api/outfit-comparisons';

async function readProgress(response: Response): Promise<ComparisonProgress> {
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error);
  }
  return body;
}

/** Walks the user through the comparison. `error` says what failed, and `progress` stays as it was. */
export function useOutfitComparison() {
  const [progress, setProgress] = useState<ComparisonProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isMakingOutfits, setIsMakingOutfits] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setProgress(await readProgress(await apiGet(BASE)));
    } catch (failure) {
      reportFailure('Could not load the comparison', failure);
      setError("We couldn't load the comparison.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const makeNext = async () => {
    setError(null);
    setIsMakingOutfits(true);
    try {
      setProgress(await readProgress(await apiPost(BASE)));
    } catch (failure) {
      reportFailure('Could not make outfits to compare', failure);
      setError("We couldn't make the next outfits. Your answers so far are saved.");
    } finally {
      setIsMakingOutfits(false);
    }
  };

  const choose = async (id: string, choice: ComparisonChoice, notes: string) => {
    setError(null);
    setIsSaving(true);
    try {
      const next = await readProgress(await apiPut(`${BASE}/${id}/choice`, { choice, notes }));
      setProgress(next);
      if (!next.results && !next.open) {
        await makeNext();
      }
    } catch (failure) {
      reportFailure('Could not save the choice', failure);
      setError("We couldn't save your choice. Please choose again.");
    } finally {
      setIsSaving(false);
    }
  };

  return { progress, error, isMakingOutfits, isSaving, load, makeNext, choose };
}
