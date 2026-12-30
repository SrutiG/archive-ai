import type { OwnPhoto, OwnPhotoKind } from '../domain';
import { database } from './connection';
import { insertRows } from './rows';

/** The oldest first. */
export async function getOwnPhotos(userId: string): Promise<OwnPhoto[]> {
  const rows = await database.query<{ id: string; kind: OwnPhotoKind; image_url: string }>(
    'SELECT id, kind, image_url FROM own_photos WHERE user_id = $1 ORDER BY created_at, id',
    [userId]
  );
  return rows.map(row => ({ id: row.id, kind: row.kind, imageUrl: row.image_url }));
}

export async function insertOwnPhoto(userId: string, { id, kind, imageUrl }: OwnPhoto): Promise<void> {
  await insertRows('own_photos', [
    { id, user_id: userId, kind, image_url: imageUrl, created_at: new Date().toISOString() },
  ]);
}

export async function deleteOwnPhoto(userId: string, id: string): Promise<void> {
  await database.query('DELETE FROM own_photos WHERE user_id = $1 AND id = $2', [userId, id]);
}
