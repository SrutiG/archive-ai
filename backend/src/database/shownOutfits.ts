import { v4 as uuidv4 } from 'uuid';
import type { WornPiece } from '../domain';
import { database } from './connection';
import { insertRows, readJson, readList, toJson } from './rows';

/** What the stylist told the user about an outfit. */
export interface StylistNotes {
  justification?: string;
  stylingSuggestions: string[];
  worn?: WornPiece[];
}

interface ShownOutfit extends StylistNotes {
  itemIds: string[];
}

/** Item ids of the outfits that the user was shown last, newest first. */
export async function getRecentlyShownOutfits(userId: string, limit: number): Promise<string[][]> {
  const rows = await database.query<{ item_ids: string }>(
    'SELECT item_ids FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  return rows.map(row => readList(row.item_ids));
}

/** Ids of the items that the user was shown worn in another way in their last `limit` outfits, latest first. */
export async function getRecentlyWornAnotherWay(userId: string, limit: number): Promise<string[]> {
  const rows = await database.query<{ worn: string | null }>(
    'SELECT worn FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  const itemIds = rows.flatMap(row => readJson<WornPiece[]>(row.worn) ?? []).map(({ itemId }) => itemId);
  return [...new Set(itemIds)];
}

export async function insertShownOutfits(userId: string, outfits: ShownOutfit[], prompt?: string): Promise<void> {
  const createdAt = new Date().toISOString();
  await insertRows(
    'shown_outfits',
    outfits.map(({ itemIds, justification, stylingSuggestions, worn }) => ({
      id: uuidv4(),
      user_id: userId,
      item_ids: toJson(itemIds),
      prompt,
      justification,
      styling_suggestions: toJson(stylingSuggestions),
      worn: toJson(worn),
      created_at: createdAt,
    }))
  );
}

/** What the stylist last said about wearing exactly these pieces, in any order. Empty when the user put them together. */
export async function getStylistNotes(userId: string, itemIds: string[]): Promise<StylistNotes> {
  const [row] = await database.query<{ justification: string | null; styling_suggestions: string; worn: string | null }>(
    `SELECT justification, styling_suggestions, worn FROM (
       SELECT user_id, item_ids, justification, styling_suggestions, worn, created_at FROM shown_outfits
       UNION ALL
       SELECT user_id, item_ids, justification, styling_suggestions, worn, created_at FROM saved_outfits
     ) AS outfits
     WHERE user_id = $1 AND styling_suggestions IS NOT NULL
       AND item_ids::jsonb @> $2::jsonb AND item_ids::jsonb <@ $2::jsonb
     ORDER BY created_at DESC LIMIT 1`,
    [userId, toJson(itemIds)]
  );
  return {
    justification: row?.justification ?? undefined,
    stylingSuggestions: row ? readList(row.styling_suggestions) : [],
    worn: readJson<WornPiece[]>(row?.worn) ?? undefined,
  };
}
