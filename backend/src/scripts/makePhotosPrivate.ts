import 'dotenv/config';
import * as db from '../database';
import { copyPhotoToPrivate } from '../services/photos';
import { createPhotoBucket, deleteFile, isPublicPhotoUrl } from '../supabaseStorage';

/**
 * Moves photos that were uploaded before photos were private. Safe to run again: it only looks at
 * items that still use a public photo. Run with --apply to make the change, or without to count them.
 */
async function makePhotosPrivate(): Promise<void> {
  const items = (await db.getAllItems()).filter(item => isPublicPhotoUrl(item.imageUrl ?? ''));
  if (!process.argv.includes('--apply')) {
    console.log(`${items.length} photos are public. Run again with --apply to make them private.`);
    return;
  }

  await createPhotoBucket();
  let failures = 0;
  for (const { id, imageUrl } of items) {
    try {
      // The public copy goes last, so that stopping halfway never leaves an item without its photo.
      await db.updateItem(id, { imageUrl: await copyPhotoToPrivate(imageUrl!) });
      await deleteFile(imageUrl!);
    } catch (error) {
      failures++;
      console.error(`Item ${id}: ${imageUrl} is still public:`, error);
    }
  }
  console.log(`Made ${items.length - failures} of ${items.length} photos private.`);
  process.exitCode = failures > 0 ? 1 : 0;
}

makePhotosPrivate()
  .catch(error => {
    console.error('Could not make the photos private:', error);
    process.exitCode = 1;
  })
  .finally(() => db.closeDatabase());
