import * as db from '../database';
import { readLimit } from '../shared/readLimit';

const DEFAULT_DAILY_LIMIT = 500;

const DEFAULT_DAILY_LISTING_SEARCHES = 20;

const DEFAULT_DAILY_PICTURES = 10;

/**
 * Counts one background search for an item's listing. Its own, much lower limit keeps these from using
 * up the requests that people need for outfits.
 */
export async function countListingSearch(): Promise<boolean> {
  return db.countPaidCall(`${today()} listing searches`, readLimit('LISTING_SEARCHES_PER_DAY', DEFAULT_DAILY_LISTING_SEARCHES));
}

/** Counts one new picture of an outfit towards the user's own limit, so that one person cannot use up the app's. */
export async function countOutfitPicture(userId: string): Promise<boolean> {
  return db.countPaidCall(`${today()} pictures ${userId}`, readLimit('OUTFIT_PICTURES_PER_DAY', DEFAULT_DAILY_PICTURES));
}

/**
 * Counts one paid request for the whole app. Returns false when today's limit (UTC) is already used up.
 * The count is in the database, so a restart does not reset it.
 */
export async function countPaidCall(): Promise<boolean> {
  return db.countPaidCall(today(), readLimit('PAID_CALLS_PER_DAY', DEFAULT_DAILY_LIMIT));
}

const today = (): string => new Date().toISOString().slice(0, 10);
