/** The ways of making outfits that a user can compare without knowing which is which. */
export type GeneratorVersion = 'original' | 'stylist' | 'strongStylist';

export type ComparisonChoice = 'left' | 'right' | 'tie';

/** Outfits from two versions for the same request. Each outfit is a list of item ids. */
export interface OutfitComparison {
  id: string;
  prompt: string;
  leftVersion: GeneratorVersion;
  leftOutfits: string[][];
  rightVersion: GeneratorVersion;
  rightOutfits: string[][];
  choice?: ComparisonChoice;
  /** Why the user chose this. They call the left outfit A and the right one B. */
  notes?: string;
  createdAt: string;
}
