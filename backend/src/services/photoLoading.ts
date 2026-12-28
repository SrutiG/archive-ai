import fs from 'fs';
import path from 'path';
import type { WardrobeItem } from '../domain';
import { readBytes } from '../security/pageLimits';
import { safeFetch } from '../security/urlGuard';
import { log } from '../shared/log';
import { isSupabaseConfigured } from '../supabaseStorage';
import { cleanPhoto } from './photoCleaning';
import { UPLOADS_DIR, externalImageUrl, storePhoto, withPhotoLinks } from './photos';

const TIMEOUT_MS = 10_000;
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

/** The item's own photo, from our storage or from the shop's site. Throws when it cannot be opened. */
export async function loadPhoto(item: WardrobeItem): Promise<Buffer> {
  const [{ imageUrl }] = await withPhotoLinks([item]);
  if (!imageUrl) {
    throw new Error('The photo has no link');
  }
  if (imageUrl.startsWith('/uploads/')) {
    return fs.promises.readFile(path.join(UPLOADS_DIR, path.basename(imageUrl)));
  }
  return downloadPhoto(imageUrl);
}

/**
 * Keeps a private copy of a shop's photo for its owner, because the link breaks when the shop takes the page
 * down. Returns the link itself when the photo cannot be copied, and nothing when it is not a shop's link.
 */
export async function keepShopPhoto(link: unknown): Promise<string | undefined> {
  const url = externalImageUrl(link);
  // Without Supabase, photos are kept on this computer's disk, where the browser does not show them
  if (!url || !isSupabaseConfigured()) {
    return url;
  }
  try {
    return await storePhoto(await cleanPhoto(await downloadPhoto(url)), 'shop-photo');
  } catch (error) {
    log.warn('Could not copy a shop photo', error);
    return url;
  }
}

async function downloadPhoto(url: string): Promise<Buffer> {
  const response = await safeFetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`The photo's site answered with status ${response.status}`);
  }
  return readBytes(response, MAX_PHOTO_BYTES);
}
