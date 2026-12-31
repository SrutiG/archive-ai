import type { OutfitStrategy } from '../../domain';
import type { OutfitGenerator } from './outfitGenerator';
import { StylistGenerator } from './stylist';

export { OUTFITS_SHOWN } from './outfitGenerator';
export { addGuides } from './waysToWear';
export type { CheckedOutfitSet, GeneratedOutfit, OutfitBrief, OutfitSet } from './outfitGenerator';

/** The generator for each strategy. The comparison page and the test bench can use any of them. */
export const OUTFIT_GENERATORS: Record<OutfitStrategy, OutfitGenerator> = {
  stylist: new StylistGenerator('outfitStylist'),
  strongStylist: new StylistGenerator('strongOutfitStylist'),
};

export const isStrategy = (word: string): word is OutfitStrategy => word in OUTFIT_GENERATORS;

/** The one behind the Outfits page. Change this line to switch the app to another. */
export const appGenerator = OUTFIT_GENERATORS.stylist;
