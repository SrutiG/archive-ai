import type { Figure, OutfitPicture } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface PictureRow {
  image_url: string;
  pieces_drawn: string;
}

/** The same items in any order are the same outfit. */
const outfitKey = (itemIds: string[]) => toJson([...itemIds].sort());

/** The outfit's newest picture on that figure, or on the other one when there is none. */
export async function getOutfitPicture(userId: string, itemIds: string[], figure: Figure): Promise<OutfitPicture | null> {
  const [row] = await database.query<PictureRow>(
    `SELECT image_url, pieces_drawn FROM outfit_pictures WHERE user_id = $1 AND item_ids = $2
     ORDER BY (drawn_on = $3) DESC, created_at DESC LIMIT 1`,
    [userId, outfitKey(itemIds), figure]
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

/** For each of the user's outfits, the picture that `getOutfitPicture` finds. */
export async function getOutfitPictures(userId: string, figure: Figure): Promise<NewestPicture[]> {
  const rows = await database.query<{ id: string; item_ids: string; image_url: string; created_at: string }>(
    `SELECT DISTINCT ON (item_ids) id, item_ids, image_url, created_at FROM outfit_pictures
     WHERE user_id = $1 ORDER BY item_ids, (drawn_on = $2) DESC, created_at DESC`,
    [userId, figure]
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
  drawnOn: Figure;
  prompt: string;
  model: string;
  appVersion?: string;
}

/** Keeps the outfit's earlier pictures, because the user can still grade what the app made. */
export async function insertOutfitPicture(
  userId: string,
  itemIds: string[],
  { imageUrl, piecesDrawn, drawnOn, prompt, model, appVersion }: OutfitPicture & PictureOrigin
): Promise<void> {
  await insertRows('outfit_pictures', [
    {
      user_id: userId,
      item_ids: outfitKey(itemIds),
      image_url: imageUrl,
      pieces_drawn: piecesDrawn,
      drawn_on: drawnOn,
      prompt,
      model,
      app_version: appVersion,
      created_at: new Date().toISOString(),
    },
  ]);
}

/** How many pictures show the user, and not a mannequin. */
export async function countPicturesOfUser(userId: string): Promise<number> {
  const [{ count }] = await database.query<{ count: string }>(
    "SELECT COUNT(*) AS count FROM outfit_pictures WHERE user_id = $1 AND drawn_on = 'me'",
    [userId]
  );
  return Number(count);
}

/** Forgets every picture that shows the user, with its grade, and returns where they were stored. */
export async function deletePicturesOfUser(userId: string): Promise<string[]> {
  const rows = await database.query<{ image_url: string }>(
    "DELETE FROM outfit_pictures WHERE user_id = $1 AND drawn_on = 'me' RETURNING image_url",
    [userId]
  );
  return rows.map(row => row.image_url);
}
