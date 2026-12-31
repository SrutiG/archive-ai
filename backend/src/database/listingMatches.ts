import type { FoundListing, ListingMatchStatus } from '../domain';
import { database } from './connection';
import { insertRows, readJson, toJson } from './rows';

interface MatchRow {
  item_id: string;
  listing: string;
  details: string;
}

export interface OpenMatch extends FoundListing {
  itemId: string;
}

/** Matches that wait for the user's answer, newest first. */
export async function getOpenListingMatches(userId: string): Promise<OpenMatch[]> {
  const rows = await database.query<MatchRow>(
    `SELECT item_id, listing, details FROM listing_matches
     WHERE user_id = $1 AND status = 'open'
       AND item_id IN (SELECT id FROM wardrobe_items WHERE deleted_at IS NULL)
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows.map(row => ({
    itemId: row.item_id,
    listing: readJson<FoundListing['listing']>(row.listing)!,
    details: readJson<FoundListing['details']>(row.details) ?? {},
  }));
}

/** Items that had a listing at any time, or whose search found nothing since `emptySearchesSince`. */
export async function getItemIdsWithListingSearch(userId: string, emptySearchesSince: Date): Promise<Set<string>> {
  const rows = await database.query<{ item_id: string }>(
    "SELECT item_id FROM listing_matches WHERE user_id = $1 AND (status != 'none' OR created_at >= $2)",
    [userId, emptySearchesSince.toISOString()]
  );
  return new Set(rows.map(row => row.item_id));
}

/** Records what a search found, or that it found nothing. */
export async function saveListingSearch(userId: string, itemId: string, found: FoundListing | null): Promise<void> {
  const status: ListingMatchStatus = found ? 'open' : 'none';
  const row = {
    item_id: itemId,
    user_id: userId,
    status,
    listing: toJson(found?.listing),
    details: toJson(found?.details),
    created_at: new Date().toISOString(),
  };
  await insertRows('listing_matches', [row], { replaceOn: 'item_id' });
}

/** Returns false when the match was already answered, so that two answers cannot both count. */
export async function answerListingMatch(itemId: string, status: 'accepted' | 'rejected'): Promise<boolean> {
  const rows = await database.query(
    "UPDATE listing_matches SET status = $2 WHERE item_id = $1 AND status = 'open' RETURNING item_id",
    [itemId, status]
  );
  return rows.length > 0;
}
