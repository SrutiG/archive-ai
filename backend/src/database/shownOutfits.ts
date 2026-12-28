import { v4 as uuidv4 } from 'uuid';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface ShownOutfit {
  itemIds: string[];
  stylingSuggestions: string[];
}

/** Item ids of the outfits that the user was shown last, newest first. */
export async function getRecentlyShownOutfits(userId: string, limit: number): Promise<string[][]> {
  const rows = await database.query<{ item_ids: string }>(
    'SELECT item_ids FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  return rows.map(row => readList(row.item_ids));
}

export async function insertShownOutfits(userId: string, outfits: ShownOutfit[], prompt?: string): Promise<void> {
  const createdAt = new Date().toISOString();
  await insertRows(
    'shown_outfits',
    outfits.map(({ itemIds, stylingSuggestions }) => ({
      id: uuidv4(),
      user_id: userId,
      item_ids: toJson(itemIds),
      prompt,
      styling_suggestions: toJson(stylingSuggestions),
      created_at: createdAt,
    }))
  );
}

/** What the stylist last said about wearing exactly these pieces, in any order. Empty when the user put them together. */
export async function getStylingSuggestions(userId: string, itemIds: string[]): Promise<string[]> {
  const [row] = await database.query<{ styling_suggestions: string }>(
    `SELECT styling_suggestions FROM (
       SELECT user_id, item_ids, styling_suggestions, created_at FROM shown_outfits
       UNION ALL
       SELECT user_id, item_ids, styling_suggestions, created_at FROM saved_outfits
     ) AS outfits
     WHERE user_id = $1 AND styling_suggestions IS NOT NULL
       AND item_ids::jsonb @> $2::jsonb AND item_ids::jsonb <@ $2::jsonb
     ORDER BY created_at DESC LIMIT 1`,
    [userId, toJson(itemIds)]
  );
  return row ? readList(row.styling_suggestions) : [];
}
