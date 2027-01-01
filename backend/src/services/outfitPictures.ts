import sharp from 'sharp';
import { OUTFIT_PICTURE } from '../aiConfig';
import * as db from '../database';
import {
  bodyInPicture,
  describeHair,
  type BodyInPicture,
  type Figure,
  type OutfitPicture,
  type OwnPhoto,
  type WardrobeItem,
} from '../domain';
import { bodyOutline } from '../domain/bodyOutline';
import { changedPicturePrompt, compareOutfits, type PieceChanges } from '../domain/changedOutfit';
import { canBeDrawn, describeSources, inFixedOrder, outfitPicturePrompt, type OutfitToDraw } from '../domain/outfitPicture';
import { getAppVersion } from '../shared/appVersion';
import { log } from '../shared/log';
import { RequestError } from '../shared/requestError';
import { findOriginalPieces, getNotes } from './changedOutfits';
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
  /** The items of the outfit that the user changed into this one. Its picture is then changed too, and not drawn anew. */
  changedFrom?: unknown;
}

/** A picture that only needs some of its pieces changed. */
interface PictureToChange {
  imageUrl: string;
  changes: PieceChanges;
}

/** Pictures being drawn now, so that asking twice at once pays once. */
const beingDrawn = new Map<string, Promise<OutfitPicture>>();

/** The picture of an outfit on a mannequin, or on the user if they chose that. Draws it the first time, and answers with the saved one after that. */
export async function getOutfitPicture(userId: string, { itemIds, redraw, changedFrom }: PictureRequest) {
  const items = requireOutfitItems(await db.getItemsByUser(userId), { itemIds }, 'visualize an outfit');
  const pieces = [...new Set(items)];
  if (pieces.length > MAX_PIECES) {
    throw new RequestError(400, `An outfit can have up to ${MAX_PIECES} pieces.`);
  }

  const wearer = await getWearer(userId);
  const original = await findOriginalPieces(userId, changedFrom);
  const outfit: OutfitToDraw = { pieces, ...wearer, ...(await getNotes(userId, pieces, original)) };
  const saved = await db.getOutfitPicture(userId, idsOf(pieces), wearer.figure);
  const drawNew = async () =>
    drawOnce(userId, outfit, redraw === true ? undefined : await findPictureToChange(userId, outfit, original));
  const picture = saved && redraw !== true ? saved : await drawNew();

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

type Wearer = Pick<OutfitToDraw, 'figure' | 'body' | 'hair' | 'ownPhotos'>;

async function getWearer(userId: string): Promise<Wearer> {
  const profile = await getUserProfile(userId);
  // Nothing about the user is sent to have it drawn
  if (profile.visualizeOn === 'plain-mannequin') return { figure: 'plain-mannequin', body: {} };
  const body = bodyInPicture(profile);
  const ownPhotos = profile.visualizeOn === 'me' ? await getPhotosToDrawOn(userId) : undefined;
  // Their own photos show their hair
  return ownPhotos ? { figure: 'me', body, ownPhotos } : { figure: 'mannequin', body, hair: describeHair(profile) };
}

/** The picture of the outfit before the change. None when it no longer shows that outfit as it would be drawn now. */
async function findPictureToChange(
  userId: string,
  outfit: OutfitToDraw,
  original: WardrobeItem[]
): Promise<PictureToChange | undefined> {
  if (original.length === 0) return undefined;
  const picture = await db.getOutfitPicture(userId, idsOf(original), outfit.figure);
  const { figure, body, hair, ownPhotos } = outfit;
  const before: OutfitToDraw = { pieces: original, figure, body, hair, ownPhotos, ...(await db.getStylistNotes(userId, idsOf(original))) };
  const isCurrent = picture?.piecesDrawn === describeSources(before, photoUrlsOf(original.filter(hasWorkingPhoto)));
  return picture && isCurrent ? { imageUrl: picture.imageUrl, changes: compareOutfits(original, outfit.pieces) } : undefined;
}

/** None without a full-length photo, because photos of the face alone do not show their body. */
async function getPhotosToDrawOn(userId: string): Promise<OwnPhoto[] | undefined> {
  const photos = await db.getOwnPhotos(userId);
  const fullLength = photos.find(({ kind }) => kind === 'full-length');
  return fullLength && [fullLength, ...photos.filter(({ kind }) => kind === 'face')];
}

const getFigure = async (userId: string): Promise<Figure> => (await getWearer(userId)).figure;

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

function drawOnce(userId: string, outfit: OutfitToDraw, toChange?: PictureToChange): Promise<OutfitPicture> {
  const key = `${userId} ${outfitKey(idsOf(outfit.pieces))}`;
  const inProgress = beingDrawn.get(key);
  if (inProgress) {
    return inProgress;
  }
  const drawing = draw(userId, outfit, toChange).finally(() => beingDrawn.delete(key));
  beingDrawn.set(key, drawing);
  return drawing;
}

async function draw(userId: string, outfit: OutfitToDraw, toChange?: PictureToChange): Promise<OutfitPicture> {
  const { prompt, images, photosUsed } = (toChange && (await planChange(outfit, toChange))) ?? (await planDrawing(outfit));
  if (!(await countOutfitPicture(userId))) {
    throw new RequestError(429, "You've used all of today's new pictures. Pictures you already have still open.");
  }

  const bytes = await generatePicture(prompt, OUTFIT_PICTURE, images);
  const picture: OutfitPicture = {
    imageUrl: await storePhoto({ bytes, contentType: 'image/webp' }, 'outfit.webp'),
    piecesDrawn: describeSources(outfit, photoUrlsOf(photosUsed)),
  };
  await db.insertOutfitPicture(userId, idsOf(outfit.pieces), {
    ...picture,
    drawnOn: outfit.figure,
    prompt,
    model: OUTFIT_PICTURE.model,
    appVersion: getAppVersion(),
  });
  return picture;
}

/** What to send to have a picture made. */
interface PicturePlan {
  prompt: string;
  /** As `data:` addresses, in the order that the prompt counts them. */
  images: string[];
  /** The pieces that the picture copies from their photos. */
  photosUsed: WardrobeItem[];
}

async function planDrawing(outfit: OutfitToDraw): Promise<PicturePlan> {
  const { pieces, ownPhotos, body } = outfit;
  const personOrOutline = ownPhotos ? await loadOwnPhotos(ownPhotos) : await drawOutline(body);
  const photos = await loadPhotos(pieces);
  requireEnoughDetails(pieces.filter(piece => !photos.has(piece)));
  const withPhotos = [...photos.keys()];
  return {
    prompt: outfitPicturePrompt(outfit, withPhotos),
    images: [...photos.values(), ...personOrOutline],
    photosUsed: withPhotos,
  };
}

/** Nothing when the picture cannot be opened, because the outfit can still be drawn from its pieces. */
async function planChange(outfit: OutfitToDraw, { imageUrl, changes }: PictureToChange): Promise<PicturePlan | undefined> {
  const picture = await loadPicture(imageUrl);
  if (!picture) return undefined;
  const { added } = changes;
  const photos = await loadPhotos(added);
  requireEnoughDetails(added.filter(piece => !photos.has(piece)));
  const withPhotos = [...photos.keys()];
  return {
    prompt: changedPicturePrompt(outfit, changes, withPhotos),
    images: [picture, ...photos.values()],
    photosUsed: [...outfit.pieces.filter(piece => !added.includes(piece) && hasWorkingPhoto(piece)), ...withPhotos],
  };
}

/** At its full size, because what stays the same is copied from it. */
async function loadPicture(imageUrl: string): Promise<string | undefined> {
  try {
    const bytes = await loadPhoto({ imageUrl });
    return `data:image/webp;base64,${bytes.toString('base64')}`;
  } catch (error) {
    log.warn('Drew a changed outfit without its earlier picture', error);
    return undefined;
  }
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
