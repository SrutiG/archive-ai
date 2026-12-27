import type { StyleMetrics } from '../styleMetricsTypes';

export interface SavedOutfit {
  id: string;
  itemIds: string[];
  itemTitles: string[];
  createdAt: string;
  prompt?: string; // Context/prompt used to generate this outfit
  notes?: string; // User's notes about the outfit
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
