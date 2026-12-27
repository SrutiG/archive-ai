import { getOpenAI, isAIConfigured, spendPaidCall, toAIServiceError } from '../aiClient';
import { EXAMPLE_PHOTO } from '../aiConfig';
import type { ExamplePhoto } from '../domain/examplePhotos';
import { readLimit } from '../shared/readLimit';
import { uploadBuffer } from '../supabaseStorage';
import { log } from '../shared/log';

const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_AFTER_MS = 60 * 60 * 1000;
const DEFAULT_DAILY_LIMIT = 80;

/** When each picture was last asked for. Stops repeats, and bounds what a day can cost. */
const lastAttempts = new Map<string, number>();

/** Pictures are made one at a time, so that opening a wardrobe does not start dozens of paid requests at once. */
let queue: Promise<void> = Promise.resolve();

/**
 * Makes a missing picture in the background. The first person to need a type and color pays the wait
 * for everyone: later requests find it in storage.
 */
export function makeExamplePhotoLater(photo: ExamplePhoto): void {
  if (!isAIConfigured() || !mayAttempt(photo.path)) {
    return;
  }
  lastAttempts.set(photo.path, Date.now());
  queue = queue.then(() => makeExamplePhoto(photo)).catch(error => {
    log.error('Could not make an example photo', error, { path: photo.path });
  });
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
  await uploadBuffer(await generatePicture(prompt), path, 'image/webp');
}

async function generatePicture(prompt: string): Promise<Buffer> {
  try {
    await spendPaidCall();
    const { timeoutMs, ...settings } = EXAMPLE_PHOTO;
    const response = await getOpenAI().images.generate({ ...settings, prompt }, { timeout: timeoutMs, maxRetries: 0 });
    const picture = response.data?.[0]?.b64_json;
    if (!picture) {
      throw new Error('The answer had no picture in it');
    }
    return Buffer.from(picture, 'base64');
  } catch (error) {
    throw toAIServiceError(error);
  }
}
