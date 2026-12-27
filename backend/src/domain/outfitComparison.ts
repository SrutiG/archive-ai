/** The ways of making outfits. `services/outfitGenerators` has the generator for each. */
export type OutfitStrategy = 'stylist' | 'strongStylist';

export type ComparisonChoice = 'left' | 'right' | 'tie';

/**
 * Outfits from two strategies for the same request. Each outfit is a list of item ids. An old
 * comparison may have a strategy that no longer exists.
 */
export interface OutfitComparison {
  id: string;
  prompt: string;
  leftStrategy: string;
  leftOutfits: string[][];
  rightStrategy: string;
  rightOutfits: string[][];
  choice?: ComparisonChoice;
  /** Why the user chose this. They call the left outfit A and the right one B. */
  notes?: string;
  createdAt: string;
}
