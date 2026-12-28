import type { StyleMetrics } from '../styleMetricsTypes';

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
  styleMetrics?: StyleMetrics | null;
  /** Whether it looks finished with loose hair and a bare face. Missing until it was checked. */
  worksWithoutHairOrMakeup?: boolean;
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
