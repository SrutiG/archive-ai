import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  copyToPrivatePhotos,
  deleteFile,
  deletePrivatePhoto,
  isManagedImageUrl,
  isPublicPhotoUrl,
  isSupabaseConfigured,
  savePrivatePhoto,
  signPrivatePhotos,
} from '../supabaseStorage';
import { cleanPhoto } from './photoCleaning';
import { log } from '../shared/log';

export const UPLOADS_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

/** How an item refers to a private photo in the database. It is not an address, so it opens nothing by itself. */
const PRIVATE_PHOTO = 'private-photo:';

/** Photos from before the app used Supabase were kept on a disk that is gone, so their links open nothing. */
export function hasWorkingPhoto({ imageUrl }: { imageUrl?: string }): boolean {
  return Boolean(imageUrl) && !(isSupabaseConfigured() && imageUrl!.startsWith('/uploads/'));
}

/** Keeps an uploaded photo, without its hidden details, and returns how the item should refer to it. */
export async function storePhoto(file: Express.Multer.File): Promise<string> {
  const { bytes, contentType } = await cleanPhoto(file.buffer);
  if (!isSupabaseConfigured()) {
    const fileName = `${uuidv4()}-${file.originalname}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileName), bytes);
    return `/uploads/${fileName}`;
  }
  const fileName = `${uuidv4()}.${contentType.replace('image/', '')}`;
  await savePrivatePhoto(bytes, fileName, contentType);
  return PRIVATE_PHOTO + fileName;
}

/** Copies a photo that anyone could open into the private storage, and returns the new way to refer to it. */
export async function copyPhotoToPrivate(publicUrl: string): Promise<string> {
  const fileName = uuidv4() + path.extname(new URL(publicUrl).pathname);
  await copyToPrivatePhotos(publicUrl, fileName);
  return PRIVATE_PHOTO + fileName;
}

/** Swaps each private photo for a link that the browser can open. Every item sent to a browser goes through this. */
export async function withPhotoLinks<T extends { imageUrl?: string }>(items: T[]): Promise<T[]> {
  const fileNames = items.flatMap(item => privateFileName(item.imageUrl) ?? []);
  if (fileNames.length === 0) {
    return items;
  }
  const links = await linkPhotos(fileNames);
  return items.map(item => {
    const fileName = privateFileName(item.imageUrl);
    return fileName ? { ...item, imageUrl: links.get(fileName) } : item;
  });
}

/** A wardrobe without its photos is still useful, so a storage failure must not stop it from opening. */
async function linkPhotos(fileNames: string[]): Promise<Map<string, string>> {
  try {
    return await signPrivatePhotos(fileNames);
  } catch (error) {
    log.error('Could not make links for private photos', error);
    return new Map();
  }
}

const privateFileName = (imageUrl: string | undefined): string | undefined =>
  imageUrl?.startsWith(PRIVATE_PHOTO) ? imageUrl.slice(PRIVATE_PHOTO.length) : undefined;

/**
 * Deletes a photo that this app stored. Links to shop images are left alone. A photo that cannot be
 * deleted does not stop the change to the item that no longer needs it.
 */
export async function deletePhoto(imageUrl: string | undefined): Promise<void> {
  try {
    await removePhoto(imageUrl);
  } catch (error) {
    log.warn('Could not delete a photo', error);
  }
}

async function removePhoto(imageUrl: string | undefined): Promise<void> {
  const fileName = privateFileName(imageUrl);
  if (fileName) {
    await deletePrivatePhoto(fileName);
  } else if (imageUrl && isPublicPhotoUrl(imageUrl)) {
    await deleteFile(imageUrl);
  } else if (imageUrl?.startsWith('/uploads/')) {
    fs.rmSync(path.join(UPLOADS_DIR, path.basename(imageUrl)), { force: true });
  }
}

/**
 * A shop image link, or undefined if it is not a web URL or points at our own storage. An item that
 * held someone else's stored photo would let its owner delete that photo.
 */
export function externalImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || !URL.canParse(value)) {
    return undefined;
  }
  const url = new URL(value);
  const isWebUrl = url.protocol === 'http:' || url.protocol === 'https:';
  return isWebUrl && !isManagedImageUrl(url.href) ? url.href : undefined;
}
