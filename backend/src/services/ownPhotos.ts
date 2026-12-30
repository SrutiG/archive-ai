import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import { MAX_OWN_PHOTOS, type OwnPhoto, type OwnPhotoKind } from '../domain';
import { RequestError } from '../shared/requestError';
import { cleanPhoto } from './photoCleaning';
import { deletePhoto, storePhoto, withPhotoLinks } from './photos';

/** The photos as links that the browser can open, and how many pictures were made from them. */
export async function listOwnPhotos(userId: string) {
  const [photos, pictureCount] = await Promise.all([db.getOwnPhotos(userId), db.countPicturesOfUser(userId)]);
  return { photos: await withPhotoLinks<Omit<OwnPhoto, 'imageUrl'> & { imageUrl?: string }>(photos), pictureCount };
}

/** A new full-length photo replaces the old one. A face photo is added to the others. */
export async function addOwnPhoto(userId: string, kind: unknown, photo: Buffer | undefined): Promise<void> {
  if (!isOwnPhotoKind(kind)) {
    throw new RequestError(400, 'Say if the photo is full-length or of your face.');
  }
  if (!photo) {
    throw new RequestError(400, 'Please choose a photo.');
  }
  const sameKind = (await db.getOwnPhotos(userId)).filter(other => other.kind === kind);
  if (kind === 'face' && sameKind.length >= MAX_OWN_PHOTOS.face) {
    throw new RequestError(400, `You can have up to ${MAX_OWN_PHOTOS.face} photos of your face. Delete one first.`);
  }

  const imageUrl = await storePhoto(await cleanPhoto(photo), 'own-photo');
  await db.insertOwnPhoto(userId, { id: uuidv4(), kind, imageUrl });
  if (kind === 'full-length') {
    await Promise.all(sameKind.map(replaced => removeOwnPhoto(userId, replaced)));
  }
}

/** Keeps the pictures made from it, which can be deleted with `deletePicturesOfUser`. */
export async function deleteOwnPhoto(userId: string, id: string): Promise<void> {
  const photo = (await db.getOwnPhotos(userId)).find(other => other.id === id);
  if (!photo) {
    throw new RequestError(404, 'Photo not found');
  }
  await removeOwnPhoto(userId, photo);
}

async function removeOwnPhoto(userId: string, { id, imageUrl }: OwnPhoto): Promise<void> {
  await db.deleteOwnPhoto(userId, id);
  await deletePhoto(imageUrl);
}

export async function deletePicturesOfUser(userId: string): Promise<void> {
  const imageUrls = await db.deletePicturesOfUser(userId);
  await Promise.all(imageUrls.map(deletePhoto));
}

const isOwnPhotoKind = (kind: unknown): kind is OwnPhotoKind => typeof kind === 'string' && Object.hasOwn(MAX_OWN_PHOTOS, kind);
