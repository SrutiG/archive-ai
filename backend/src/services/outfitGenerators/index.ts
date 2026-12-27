import type { GeneratorName } from '../../domain';
import type { OutfitGenerator } from './outfitGenerator';
import { StylistGenerator } from './stylist';

export type { GeneratedOutfit, OutfitBrief } from './outfitGenerator';

/** Every generator, by strategy. The comparison page and the test bench can use any of them. */
export const OUTFIT_GENERATORS: Record<GeneratorName, OutfitGenerator> = {
  stylist: new StylistGenerator('outfitStylist'),
  strongStylist: new StylistGenerator('strongOutfitStylist'),
};

/** The one behind the Outfits page. Change this line to switch the app to another. */
export const appGenerator = OUTFIT_GENERATORS.stylist;
