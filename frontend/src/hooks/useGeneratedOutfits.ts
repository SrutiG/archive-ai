import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { OutfitPlan } from '../utils/outfitPlan';

export interface WornPiece {
  itemId: string;
  how: string;
  /** The name of the guide that shows how to do it, if there is one. */
  guide?: string;
}

export interface GeneratedOutfit {
  items: string[];
  justification: string;
  stylingSuggestions: string[];
  /** The pieces that are worn in an unusual way. Missing in a set that was stored before there were any. */
  worn?: WornPiece[];
  /** How to wear the hair with it. Only when the profile says what the user's hair is like. */
  hairTip?: string;
  /** The feedback that says the user likes it. */
  likeId?: string;
  /** The feedback that says the user dislikes it. */
  dislikeId?: string;
  saved?: boolean;
  /** Missing when it was saved before there was a way to undo it. */
  savedId?: string;
}

export interface GeneratedSet {
  outfits: GeneratedOutfit[];
  /** Why there are fewer outfits than asked for, or why they may be too light for the weather. Missing when neither is so. */
  warning?: string;
  /** The request the outfits answer. Saved with an outfit and with feedback about it. */
  prompt?: string;
  /** What the prompt was written from. Missing in a set that was stored before there were plans. */
  plan?: OutfitPlan;
  /** The items that every outfit had to include. */
  selectedItemIds?: string[];
}

const EMPTY_SET: GeneratedSet = { outfits: [] };
const CHANGED_EVENT = 'archive:generated-outfits-changed';

const storageKey = (userId: string) => `archive_generated_outfits_${userId}`;

const parseSet = (stored: string | null): GeneratedSet => (stored ? JSON.parse(stored) : EMPTY_SET);

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, onChange);
  return () => window.removeEventListener(CHANGED_EVENT, onChange);
}

/**
 * The latest generated outfits, kept in this browser until the next set replaces them, because each
 * set uses one of the day's tries. They are stored outside React so that a set still arrives when
 * the user has left the page while it was being made.
 */
export function useGeneratedOutfits(userId: string) {
  const key = storageKey(userId);
  const stored = useSyncExternalStore(subscribe, () => localStorage.getItem(key));
  const generated = useMemo(() => parseSet(stored), [stored]);

  const setGenerated = useCallback(
    (next: GeneratedSet) => {
      localStorage.setItem(key, JSON.stringify(next));
      window.dispatchEvent(new Event(CHANGED_EVENT));
    },
    [key]
  );

  /** Starts from what is stored now, so that two changes in flight do not undo each other. */
  const updateOutfits = useCallback(
    (change: (outfits: GeneratedOutfit[]) => GeneratedOutfit[]) => {
      const current = parseSet(localStorage.getItem(key));
      setGenerated({ ...current, outfits: change(current.outfits) });
    },
    [key, setGenerated]
  );

  return { ...generated, setGenerated, updateOutfits };
}

/** Called on sign-out, so that the next person to use this browser cannot read them. */
export function forgetGeneratedOutfits(userId: string): void {
  localStorage.removeItem(storageKey(userId));
}
