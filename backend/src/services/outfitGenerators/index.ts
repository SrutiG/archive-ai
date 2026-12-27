import type { OutfitStrategy } from '../../domain';
import type { OutfitGenerator } from './outfitGenerator';
import { StylistGenerator } from './stylist';

export type { GeneratedOutfit, OutfitBrief } from './outfitGenerator';

/** The generator for each strategy. The test bench can use any of them. */
export const OUTFIT_GENERATORS: Record<OutfitStrategy, OutfitGenerator> = {
  stylist: new StylistGenerator(),
};

/** The one behind the Outfits page. Change this line to switch the app to another. */
export const appGenerator = OUTFIT_GENERATORS.stylist;
