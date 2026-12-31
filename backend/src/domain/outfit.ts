import type { StyleMetrics } from '../styleMetricsTypes';

/** A piece worn in another way than it was made for. */
export interface WornPiece {
  itemId: string;
  /** In a few words, such as "tied around the waist by its sleeves". */
  how: string;
}

/** The window with drawn steps for an idea that words do not explain well. The app has the drawings. */
export type HowToGuide = 'strapless-shirt' | 'headscarf' | 'sweater-across' | 'sweater-band' | 'laced-sandals';

/** What the user saw of an earlier outfit. */
export interface SeenOutfit {
  itemIds: string[];
  /** The pieces worn in another way than usual, such as back to front. */
  worn: WornPiece[];
}

export interface SavedOutfit {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string; // Context/prompt used to generate this outfit
  notes?: string; // User's notes about the outfit
  /** Why the stylist put these pieces together. Outfits saved before 2026-12-28 have neither this nor suggestions. */
  justification?: string;
  stylingSuggestions?: string[];
  worn?: WornPiece[];
  /** How to wear the hair with it. */
  hairTip?: string;
  styleMetrics?: StyleMetrics | null;
  saved: boolean;
}

export interface OutfitFeedback {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  type: 'like' | 'dislike';
  feedback?: string; // Optional user feedback text
  createdAt: string;
  prompt?: string; // The prompt used when this outfit was generated
  styleMetrics?: StyleMetrics | null;
  outfitId?: string;
  outfit?: SavedOutfit | null;
}
