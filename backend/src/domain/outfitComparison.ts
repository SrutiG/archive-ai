/** The strategies for making outfits. Each is a class in `services/outfitGenerators`. */
export type GeneratorName = 'stylist' | 'strongStylist';

export type ComparisonChoice = 'left' | 'right' | 'tie';

/**
 * Outfits from two generators for the same request. Each outfit is a list of item ids. An old
 * comparison may name a generator that no longer exists.
 */
export interface OutfitComparison {
  id: string;
  prompt: string;
  leftVersion: string;
  leftOutfits: string[][];
  rightVersion: string;
  rightOutfits: string[][];
  choice?: ComparisonChoice;
  /** Why the user chose this. They call the left outfit A and the right one B. */
  notes?: string;
  createdAt: string;
}
