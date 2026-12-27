import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { deleteFile, isManagedImageUrl, isSupabaseConfigured, uploadBuffer } from '../supabaseStorage';
import { cleanPhoto } from './photoCleaning';

export const UPLOADS_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

/** Keeps an uploaded photo, without its hidden details, and returns its address. */
export async function storePhoto(file: Express.Multer.File): Promise<string> {
  const { bytes, contentType } = await cleanPhoto(file.buffer);
  const fileName = `${uuidv4()}-${file.originalname}`;
  if (isSupabaseConfigured()) {
    try {
      return await uploadBuffer(bytes, fileName, contentType);
    } catch (error) {
      console.error('Supabase upload failed, keeping the photo on this server instead:', error);
    }
  }
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), bytes);
  return `/uploads/${fileName}`;
}

/** Deletes a photo that this app stored. Links to shop images are left alone. */
export async function deletePhoto(imageUrl: string | undefined): Promise<void> {
  if (!imageUrl || !isManagedImageUrl(imageUrl)) {
    return;
  }
  if (isSupabaseConfigured()) {
    await deleteFile(imageUrl);
  } else {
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
