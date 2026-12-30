import { database } from './connection';
import { prepareSchema } from './schema';

export * from './cityForecasts';
export * from './explore';
export * from './feedback';
export * from './grades';
export * from './items';
export * from './listingMatches';
export * from './outfitPictures';
export * from './outfits';
export * from './outfitComparisons';
export * from './ownPhotos';
export * from './paidCalls';
export * from './pieceSuggestions';
export * from './profiles';
export * from './shownOutfits';
export * from './styleRules';
export * from './users';

let schemaReady: Promise<void> | null = null;

/** Creates missing tables and columns. Run it before the first query. It can be called again if it fails. */
export function initializeSchema(): Promise<void> {
  schemaReady ??= prepareSchema(database).catch(error => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

export function closeDatabase(): Promise<void> {
  return database.close();
}
