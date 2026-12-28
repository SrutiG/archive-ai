import { outfitLasts } from './outfitComfort';
import { ownedItems, type OutfitWithPieces } from './outfitPieces';
import { suitsTemperature } from './outfitWeather';

/** What a saved outfit has to be good for today. */
export interface OutfitNeeds {
  comfort?: 'all-day' | 'few-hours';
  noHairOrMakeup?: boolean;
  fahrenheit?: number;
}

/** Whether an outfit can be worn now. Not if a piece of it is gone. */
export function meetsNeeds({ outfit, pieces }: OutfitWithPieces, { comfort, noHairOrMakeup, fahrenheit }: OutfitNeeds): boolean {
  const owned = ownedItems(pieces);
  return (
    owned.length === pieces.length &&
    (!noHairOrMakeup || outfit.worksWithoutHairOrMakeup === true) &&
    (!comfort || outfitLasts(owned, comfort)) &&
    (fahrenheit === undefined || suitsTemperature(owned, fahrenheit))
  );
}
