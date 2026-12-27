import sharp, { type Sharp } from 'sharp';
import { RequestError } from '../shared/requestError';
import { log } from '../shared/log';

/** Room for a 50 megapixel phone photo. A small file can claim to be far larger and use up the memory. */
const MAX_PIXELS = 60_000_000;
/** Sharp on any screen the app is used on. Reading a phone photo at full size takes most of the server's 512 MB. */
const MAX_SIDE = 2_048;
const QUALITY = 90;
/** Enough to tell a knit from a weave. A larger picture costs more to have read. */
const MAX_SIDE_FOR_AI = 1_024;

/** How each kind of photo is saved again. SVG and other formats that sharp can read are not accepted. */
const SAVE_AS: Record<string, (photo: Sharp) => Sharp> = {
  jpeg: (photo) => photo.jpeg({ quality: QUALITY }),
  png: (photo) => photo.png(),
  gif: (photo) => photo.gif(),
  webp: (photo) => photo.webp({ quality: QUALITY }),
  // Shops serve AVIF under .png and .jpg names. It is slow to write, so it becomes WebP.
  heif: (photo) => photo.webp({ quality: QUALITY }),
};

export interface CleanPhoto {
  bytes: Buffer;
  contentType: string;
}

/**
 * Saves the picture again without the details a camera hides in the file, such as where it was taken.
 * Anyone with a photo's link can download it, so these must be gone before it is stored.
 */
export async function cleanPhoto(original: Buffer): Promise<CleanPhoto> {
  try {
    const { format, pages = 1 } = await sharp(original).metadata();
    const saveAgain = SAVE_AS[format];
    if (!saveAgain) {
      throw new Error(`Photos of type ${format} are not accepted`);
    }
    // The camera's rotation is one of the hidden details, so autoOrient turns the picture itself.
    const photo = sharp(original, { animated: pages > 1, limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .keepIccProfile();
    const { data, info } = await saveAgain(photo).toBuffer({ resolveWithObject: true });
    return { bytes: data, contentType: `image/${info.format}` };
  } catch (error) {
    log.warn('Could not read an uploaded photo', error);
    throw new RequestError(400, "We couldn't read that photo. Try a different one, or a smaller version of it.");
  }
}

/** A small copy for the AI to look at, as a `data:` address. */
export async function toAIPhoto({ bytes }: Pick<CleanPhoto, 'bytes'>): Promise<string> {
  const small = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .autoOrient()
    .resize({ width: MAX_SIDE_FOR_AI, height: MAX_SIDE_FOR_AI, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: 'white' })
    .jpeg()
    .toBuffer();
  return `data:image/jpeg;base64,${small.toString('base64')}`;
}
