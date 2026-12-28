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

/** A part of a photo, in shares of its width and height, so that it fits any size of the same photo. */
export interface PhotoArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Turns an area of the photo's square copy into one of the photo itself. */
export async function fromSquare({ bytes }: Pick<CleanPhoto, 'bytes'>, area: PhotoArea): Promise<PhotoArea> {
  const { width, height } = await sharp(bytes).metadata();
  const longest = Math.max(width, height);
  const across = longest / width;
  const down = longest / height;
  const left = Math.min(1, area.left * across);
  const top = Math.min(1, area.top * down);
  return {
    left,
    top,
    width: Math.min(1 - left, area.width * across),
    height: Math.min(1 - top, area.height * down),
  };
}

export async function cropPhoto({ bytes }: Pick<CleanPhoto, 'bytes'>, area: PhotoArea): Promise<Buffer> {
  const photo = sharp(bytes);
  const { width, height } = await photo.metadata();
  const left = Math.floor(area.left * width);
  const top = Math.floor(area.top * height);
  return photo
    .extract({
      left,
      top,
      width: Math.max(1, Math.min(width - left, Math.round(area.width * width))),
      height: Math.max(1, Math.min(height - top, Math.round(area.height * height))),
    })
    .toBuffer();
}

/**
 * A copy for the AI to point at things in. It measures places along the longer side of a photo, so the
 * shorter side is filled up with white, to the right or below.
 */
export async function toSquareAIPhoto({ bytes }: Pick<CleanPhoto, 'bytes'>): Promise<string> {
  const square = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
    .resize({ width: MAX_SIDE_FOR_AI, height: MAX_SIDE_FOR_AI, fit: 'contain', position: 'left top', background: 'white' })
    .flatten({ background: 'white' })
    .jpeg()
    .toBuffer();
  return `data:image/jpeg;base64,${square.toString('base64')}`;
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
