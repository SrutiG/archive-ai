import type { OutfitPicture } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface PictureRow {
  image_url: string;
  pieces_drawn: string;
}

/** The same items in any order are the same outfit. */
const outfitKey = (itemIds: string[]) => toJson([...itemIds].sort());

/** The newest picture of the outfit. */
export async function getOutfitPicture(userId: string, itemIds: string[]): Promise<OutfitPicture | null> {
  const [row] = await database.query<PictureRow>(
    'SELECT image_url, pieces_drawn FROM outfit_pictures WHERE user_id = $1 AND item_ids = $2 ORDER BY created_at DESC LIMIT 1',
    [userId, outfitKey(itemIds)]
  );
  return row ? { imageUrl: row.image_url, piecesDrawn: row.pieces_drawn } : null;
}

export interface NewestPicture {
  id: string;
  /** The items that it shows. */
  itemIds: string[];
  imageUrl: string;
  createdAt: string;
}

/** The newest picture of each of the user's outfits. */
export async function getOutfitPictures(userId: string): Promise<NewestPicture[]> {
  const rows = await database.query<{ id: string; item_ids: string; image_url: string; created_at: string }>(
    `SELECT DISTINCT ON (item_ids) id, item_ids, image_url, created_at FROM outfit_pictures
     WHERE user_id = $1 ORDER BY item_ids, created_at DESC`,
    [userId]
  );
  return rows.map(row => ({
    id: row.id,
    itemIds: readList(row.item_ids),
    imageUrl: row.image_url,
    createdAt: row.created_at,
  }));
}

/** What a picture was made with, to compare later how well that worked. */
interface PictureOrigin {
  prompt: string;
  model: string;
  appVersion?: string;
}

/** Keeps the outfit's earlier pictures, because the user can still grade what the app made. */
export async function insertOutfitPicture(
  userId: string,
  itemIds: string[],
  { imageUrl, piecesDrawn, prompt, model, appVersion }: OutfitPicture & PictureOrigin
): Promise<void> {
  await insertRows('outfit_pictures', [
    {
      user_id: userId,
      item_ids: outfitKey(itemIds),
      image_url: imageUrl,
      pieces_drawn: piecesDrawn,
      prompt,
      model,
      app_version: appVersion,
      created_at: new Date().toISOString(),
    },
  ]);
}
