import type { OutfitPicture } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface PictureRow {
  image_url: string;
  pieces_drawn: string;
}

/** The same items in any order are the same outfit. */
const outfitKey = (itemIds: string[]) => toJson([...itemIds].sort());

export async function getOutfitPicture(userId: string, itemIds: string[]): Promise<OutfitPicture | null> {
  const [row] = await database.query<PictureRow>(
    'SELECT image_url, pieces_drawn FROM outfit_pictures WHERE user_id = $1 AND item_ids = $2',
    [userId, outfitKey(itemIds)]
  );
  return row ? { imageUrl: row.image_url, piecesDrawn: row.pieces_drawn } : null;
}

/** Every picture of the user's outfits, with the items that each one shows. */
export async function getOutfitPictures(userId: string): Promise<{ itemIds: string[]; imageUrl: string }[]> {
  const rows = await database.query<{ item_ids: string; image_url: string }>(
    'SELECT item_ids, image_url FROM outfit_pictures WHERE user_id = $1',
    [userId]
  );
  return rows.map(row => ({ itemIds: readList(row.item_ids), imageUrl: row.image_url }));
}

/** Replaces the outfit's earlier picture, if it has one. */
export async function saveOutfitPicture(userId: string, itemIds: string[], picture: OutfitPicture): Promise<void> {
  const row = {
    user_id: userId,
    item_ids: outfitKey(itemIds),
    image_url: picture.imageUrl,
    pieces_drawn: picture.piecesDrawn,
    created_at: new Date().toISOString(),
  };
  await insertRows('outfit_pictures', [row], { replaceOn: 'user_id, item_ids' });
}

/** Forgets every picture that shows this item, and returns where they were stored. */
export async function deletePicturesWithItem(userId: string, itemId: string): Promise<string[]> {
  const rows = await database.query<{ image_url: string }>(
    `DELETE FROM outfit_pictures WHERE user_id = $1 AND item_ids::jsonb @> to_jsonb($2::text) RETURNING image_url`,
    [userId, itemId]
  );
  return rows.map(row => row.image_url);
}
