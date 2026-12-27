import { v4 as uuidv4 } from 'uuid';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

/** Item ids of the outfits that the user was shown last, newest first. */
export async function getRecentlyShownOutfits(userId: string, limit: number): Promise<string[][]> {
  const rows = await database.query<{ item_ids: string }>(
    'SELECT item_ids FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  return rows.map(row => readList(row.item_ids));
}

export async function insertShownOutfits(userId: string, outfits: string[][], prompt?: string): Promise<void> {
  const createdAt = new Date().toISOString();
  await insertRows(
    'shown_outfits',
    outfits.map(itemIds => ({
      id: uuidv4(),
      user_id: userId,
      item_ids: toJson(itemIds),
      prompt,
      created_at: createdAt,
    }))
  );
}
