import sharp from 'sharp';
import { OUTFIT_PICTURE } from '../aiConfig';
import * as db from '../database';
import { bodyInPicture, describeHair, type BodyInPicture, type OutfitPicture, type WardrobeItem } from '../domain';
import { bodyOutline } from '../domain/bodyOutline';
import { canBeDrawn, describeSources, inFixedOrder, outfitPicturePrompt, type OutfitToDraw } from '../domain/outfitPicture';
import { getAppVersion } from '../shared/appVersion';
import { log } from '../shared/log';
import { RequestError } from '../shared/requestError';
import { requireOutfitItems } from './outfitItems';
import { countOutfitPicture, getPicturesLeft } from './paidCallQuota';
import { loadPhoto } from './photoLoading';
import { toAIPhoto } from './photoCleaning';
import { hasWorkingPhoto, storePhoto, withPhotoLinks } from './photos';
import { generatePicture } from './pictureGeneration';
import { getUserProfile } from './userProfile';

/** More than anyone wears at once, and few enough that the prompt stays short. */
const MAX_PIECES = 15;

interface PictureRequest {
  itemIds?: unknown;
  /** Pays for a new picture even if there is one, because the items, the person or the styling suggestions changed since. */
  redraw?: unknown;
}

/** Pictures being drawn now, so that asking twice at once pays once. */
const beingDrawn = new Map<string, Promise<OutfitPicture>>();

/** The picture of an outfit on a mannequin. Draws it the first time, and answers with the saved one after that. */
export async function getOutfitPicture(userId: string, { itemIds, redraw }: PictureRequest) {
  const items = requireOutfitItems(await db.getItemsByUser(userId), { itemIds }, 'visualize an outfit');
  const pieces = [...new Set(items)];
  if (pieces.length > MAX_PIECES) {
    throw new RequestError(400, `An outfit can have up to ${MAX_PIECES} pieces.`);
  }

  const profile = await getUserProfile(userId);
  const outfit: OutfitToDraw = {
    pieces,
    body: bodyInPicture(profile),
    hair: describeHair(profile),
    ...(await db.getStylistNotes(userId, idsOf(pieces))),
  };
  const saved = await db.getOutfitPicture(userId, idsOf(pieces));
  const picture = saved && redraw !== true ? saved : await drawOnce(userId, outfit);

  const [{ imageUrl }] = await withPhotoLinks([picture as { imageUrl?: string }]);
  if (!imageUrl) {
    throw new RequestError(503, "We couldn't open the picture. It is saved, so please try again in a minute.");
  }
  const { piecesDrawn } = picture;
  return {
    imageUrl,
    isOutdated: piecesDrawn !== describeSources(outfit, photoUrlsOf(pieces.filter(hasWorkingPhoto))),
    drawnFromPhotos: pieces.filter(piece => piece.imageUrl && piecesDrawn.includes(piece.imageUrl)).map(piece => piece.title),
  };
}

/** The pictures that are already made, as links that the browser can open. Never draws one. */
export async function listOutfitPictures(userId: string) {
  const [pictures, remaining] = await Promise.all([getSavedPictures(userId), getPicturesLeft(userId)]);
  return {
    pictures: pictures.flatMap(({ itemIds, imageUrl }) => (imageUrl ? { itemIds, imageUrl } : [])),
    remaining,
  };
}

/** A picture whose file could not be opened has no address. */
type SavedPicture = Omit<db.NewestPicture, 'imageUrl'> & { imageUrl?: string };

/** The newest picture of each outfit, as links that the browser can open. */
export const getSavedPictures = async (userId: string): Promise<SavedPicture[]> =>
  withPhotoLinks<SavedPicture>(await db.getOutfitPictures(userId));

/** Finds the saved picture of an outfit, as a link that the browser can open. Never draws one. */
export async function createPictureFinder(userId: string): Promise<(itemIds: string[]) => string | undefined> {
  const pictures = await getSavedPictures(userId);
  const links = new Map(pictures.map(({ itemIds, imageUrl }) => [outfitKey(itemIds), imageUrl]));
  return itemIds => links.get(outfitKey(itemIds));
}

/** The same pieces in any order are the same outfit. */
export const outfitKey = (itemIds: string[]): string => [...new Set(itemIds)].sort().join(' ');

function drawOnce(userId: string, outfit: OutfitToDraw): Promise<OutfitPicture> {
  const key = `${userId} ${outfitKey(idsOf(outfit.pieces))}`;
  const inProgress = beingDrawn.get(key);
  if (inProgress) {
    return inProgress;
  }
  const drawing = draw(userId, outfit).finally(() => beingDrawn.delete(key));
  beingDrawn.set(key, drawing);
  return drawing;
}

async function draw(userId: string, outfit: OutfitToDraw): Promise<OutfitPicture> {
  const { pieces } = outfit;
  const photos = await loadPhotos(pieces);
  requireEnoughDetails(pieces.filter(piece => !photos.has(piece)));
  if (!(await countOutfitPicture(userId))) {
    throw new RequestError(429, "You've used all of today's new pictures. Pictures you already have still open.");
  }

  const withPhotos = [...photos.keys()];
  const prompt = outfitPicturePrompt(outfit, withPhotos);
  const bytes = await generatePicture(prompt, OUTFIT_PICTURE, [...photos.values(), ...(await drawOutline(outfit.body))]);
  const picture: OutfitPicture = {
    imageUrl: await storePhoto({ bytes, contentType: 'image/webp' }, 'outfit.webp'),
    piecesDrawn: describeSources(outfit, photoUrlsOf(withPhotos)),
  };
  await db.insertOutfitPicture(userId, idsOf(pieces), {
    ...picture,
    prompt,
    model: OUTFIT_PICTURE.model,
    appVersion: getAppVersion(),
  });
  return picture;
}

/** The photos that can be opened, by piece. One at a time, because the server has little memory. */
async function loadPhotos(pieces: WardrobeItem[]): Promise<Map<WardrobeItem, string>> {
  const photos = new Map<WardrobeItem, string>();
  for (const piece of inFixedOrder(pieces).filter(hasWorkingPhoto)) {
    try {
      photos.set(piece, await toAIPhoto({ bytes: await loadPhoto(piece) }));
    } catch (error) {
      log.warn('Drew a piece without its photo', error, { itemId: piece.id });
    }
  }
  return photos;
}

/** An image to send along, or none when too little is known about the body. */
async function drawOutline(body: BodyInPicture): Promise<string[]> {
  const outline = bodyOutline(body);
  if (!outline) {
    return [];
  }
  const image = await sharp(Buffer.from(outline)).png().toBuffer();
  return [`data:image/png;base64,${image.toString('base64')}`];
}

const photoUrlsOf = (items: WardrobeItem[]): string[] => items.flatMap(item => item.imageUrl ?? []);

function requireEnoughDetails(pieces: WardrobeItem[]): void {
  const unclear = pieces.filter(piece => !canBeDrawn(piece)).map(piece => piece.title);
  if (unclear.length > 0) {
    throw new RequestError(
      422,
      `Add a photo, or a color and a description, to these first, so that we know what to draw: ${unclear.join(', ')}.`
    );
  }
}

const idsOf = (items: WardrobeItem[]): string[] => items.map(item => item.id);
