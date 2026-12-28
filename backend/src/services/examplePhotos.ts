import { isAIConfigured } from '../aiClient';
import { EXAMPLE_PHOTO } from '../aiConfig';
import type { ExamplePhoto } from '../domain/examplePhotos';
import { readLimit } from '../shared/readLimit';
import { uploadBuffer } from '../supabaseStorage';
import { log } from '../shared/log';
import { generatePicture } from './pictureGeneration';

const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_AFTER_MS = 60 * 60 * 1000;
const DEFAULT_DAILY_LIMIT = 80;

/** When each picture was last asked for. Stops repeats, and bounds what a day can cost. */
const lastAttempts = new Map<string, number>();

/** The pictures that are being made, or wait for their turn. */
const beingMade = new Set<string>();

export const isExamplePhotoBeingMade = ({ path }: ExamplePhoto): boolean => beingMade.has(path);

/** Pictures are made one at a time, so that opening a wardrobe does not start dozens of paid requests at once. */
let queue: Promise<void> = Promise.resolve();

/**
 * Makes a missing picture in the background. The first person to need a type and color pays the wait
 * for everyone: later requests find it in storage. Returns whether the picture is on its way.
 */
export function makeExamplePhotoLater(photo: ExamplePhoto): boolean {
  const { path } = photo;
  if (beingMade.has(path)) {
    return true;
  }
  if (!isAIConfigured() || !mayAttempt(path)) {
    return false;
  }
  lastAttempts.set(path, Date.now());
  beingMade.add(path);
  queue = queue
    .then(() => makeExamplePhoto(photo))
    .catch(error => log.error('Could not make an example photo', error, { path }))
    .finally(() => beingMade.delete(path));
  return true;
}

function mayAttempt(path: string): boolean {
  const now = Date.now();
  if (now - (lastAttempts.get(path) ?? 0) < RETRY_AFTER_MS) {
    return false;
  }
  const attemptsToday = [...lastAttempts.values()].filter(time => now - time < DAY_MS).length;
  return attemptsToday < readLimit('EXAMPLE_PHOTOS_PER_DAY', DEFAULT_DAILY_LIMIT);
}

async function makeExamplePhoto({ path, prompt }: ExamplePhoto): Promise<void> {
  await uploadBuffer(await generatePicture(prompt, EXAMPLE_PHOTO), path, 'image/webp');
}
