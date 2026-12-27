import fs from 'fs';
import path from 'path';
import type { WardrobeItem } from '../domain';
import { readBytes } from '../security/pageLimits';
import { safeFetch } from '../security/urlGuard';
import { UPLOADS_DIR, withPhotoLinks } from './photos';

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
  const response = await safeFetch(imageUrl, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`The photo's site answered with status ${response.status}`);
  }
  return readBytes(response, MAX_PHOTO_BYTES);
}
