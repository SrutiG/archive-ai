import * as db from '../database';
import { log } from '../shared/log';
import { isSupabaseConfigured } from '../supabaseStorage';
import { keepShopPhoto } from './photoLoading';
import { deletePhoto, externalImageUrl } from './photos';

/** A new server first answers the people who are waiting for it. */
const START_AFTER_MS = 2 * 60 * 1000;

/**
 * Items added before the app kept its own copies still show their photo from the shop's site, and lose it
 * when the shop takes it down. Runs once per start, so a photo that could not be copied is tried again later.
 */
export function startCopyingShopPhotos(): void {
  setTimeout(() => {
    copyShopPhotos().catch(error => log.warn('Could not copy older shop photos', error));
  }, START_AFTER_MS).unref();
}

/** One at a time, because it is in no hurry and a photo takes memory while it is cleaned. */
export async function copyShopPhotos(): Promise<void> {
  if (!isSupabaseConfigured()) {
    return;
  }
  for (const { id, imageUrl } of await db.getAllItems()) {
    const link = externalImageUrl(imageUrl);
    const kept = link && (await keepShopPhoto(link));
    if (kept && kept !== link && !(await db.replacePhoto(id, { from: imageUrl!, to: kept }))) {
      // The owner changed the photo or deleted the item in the meantime
      await deletePhoto(kept);
    }
  }
}
