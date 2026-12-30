import sharp from 'sharp';
import { OUTFIT_PICTURE, PICTURE_OF_USER } from '../aiConfig';
import * as db from '../database';
import {
  bodyInPicture,
  describeHair,
  type BodyInPicture,
  type Figure,
  type OutfitPicture,
  type OwnPhoto,
  type UserProfile,
  type WardrobeItem,
} from '../domain';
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

/** The picture of an outfit on a mannequin, or on the user if they chose that. Draws it the first time, and answers with the saved one after that. */
export async function getOutfitPicture(userId: string, { itemIds, redraw }: PictureRequest) {
  const items = requireOutfitItems(await db.getItemsByUser(userId), { itemIds }, 'visualize an outfit');
  const pieces = [...new Set(items)];
  if (pieces.length > MAX_PIECES) {
    throw new RequestError(400, `An outfit can have up to ${MAX_PIECES} pieces.`);
  }

  const profile = await getUserProfile(userId);
  const ownPhotos = await getPhotosToDrawOn(userId, profile);
  const outfit: OutfitToDraw = {
    pieces,
    body: bodyInPicture(profile),
    // Their own photos show it
    hair: ownPhotos ? undefined : describeHair(profile),
    ownPhotos,
    ...(await db.getStylistNotes(userId, idsOf(pieces))),
  };
  const saved = await db.getOutfitPicture(userId, idsOf(pieces), figureOf(ownPhotos));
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

/** The user's photos, or none when outfits go on the mannequin. Photos of the face alone do not show their body. */
async function getPhotosToDrawOn(userId: string, { visualizeOn }: UserProfile): Promise<OwnPhoto[] | undefined> {
  if (visualizeOn !== 'me') {
    return undefined;
  }
  const photos = await db.getOwnPhotos(userId);
  const fullLength = photos.find(({ kind }) => kind === 'full-length');
  return fullLength && [fullLength, ...photos.filter(({ kind }) => kind === 'face')];
}

const figureOf = (ownPhotos: OwnPhoto[] | undefined): Figure => (ownPhotos ? 'me' : 'mannequin');

const getFigure = async (userId: string): Promise<Figure> =>
  figureOf(await getPhotosToDrawOn(userId, await getUserProfile(userId)));

/** The pictures that are already made, as links that the browser can open. Never draws one. */
export async function listOutfitPictures(userId: string) {
  const [pictures, remaining, figure] = await Promise.all([getSavedPictures(userId), getPicturesLeft(userId), getFigure(userId)]);
  return {
    pictures: pictures.flatMap(({ itemIds, imageUrl }) => (imageUrl ? { itemIds, imageUrl } : [])),
    remaining,
    figure,
  };
}

/** A picture whose file could not be opened has no address. */
type SavedPicture = Omit<db.NewestPicture, 'imageUrl'> & { imageUrl?: string };

/** The picture of each outfit that the app shows, as links that the browser can open. */
export const getSavedPictures = async (userId: string): Promise<SavedPicture[]> =>
  withPhotoLinks<SavedPicture>(await db.getOutfitPictures(userId, await getFigure(userId)));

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
  const { pieces, ownPhotos } = outfit;
  const personOrOutline = ownPhotos ? await loadOwnPhotos(ownPhotos) : await drawOutline(outfit.body);
  const photos = await loadPhotos(pieces);
  requireEnoughDetails(pieces.filter(piece => !photos.has(piece)));
  if (!(await countOutfitPicture(userId))) {
    throw new RequestError(429, "You've used all of today's new pictures. Pictures you already have still open.");
  }

  const withPhotos = [...photos.keys()];
  const prompt = outfitPicturePrompt(outfit, withPhotos);
  const settings = ownPhotos ? PICTURE_OF_USER : OUTFIT_PICTURE;
  const bytes = await generatePicture(prompt, settings, [...photos.values(), ...personOrOutline]);
  const picture: OutfitPicture = {
    imageUrl: await storePhoto({ bytes, contentType: 'image/webp' }, 'outfit.webp'),
    piecesDrawn: describeSources(outfit, photoUrlsOf(withPhotos)),
  };
  await db.insertOutfitPicture(userId, idsOf(pieces), {
    ...picture,
    drawnOn: figureOf(ownPhotos),
    prompt,
    model: settings.model,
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

/** Without one of them, the picture would show someone else. */
async function loadOwnPhotos(ownPhotos: OwnPhoto[]): Promise<string[]> {
  const photos: string[] = [];
  for (const { imageUrl } of ownPhotos) {
    try {
      photos.push(await toAIPhoto({ bytes: await loadPhoto({ imageUrl }) }));
    } catch (error) {
      log.error('Could not open a photo of the user', error);
      throw new RequestError(503, "We couldn't open your photos of yourself. Try again in a minute, or add them again on your profile.");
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
