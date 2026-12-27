import { OUTFIT_PICTURE } from '../aiConfig';
import * as db from '../database';
import type { OutfitPicture, WardrobeItem } from '../domain';
import { canBeDrawn, describePieces, outfitPicturePrompt } from '../domain/outfitPicture';
import { RequestError } from '../shared/requestError';
import { requireOutfitItems } from './outfitItems';
import { countOutfitPicture } from './paidCallQuota';
import { deletePhoto, storePhoto, withPhotoLinks } from './photos';
import { generatePicture } from './pictureGeneration';

/** More than anyone wears at once, and few enough that the prompt stays short. */
const MAX_PIECES = 15;

interface PictureRequest {
  itemIds?: unknown;
  /** Pays for a new picture even if there is one, because the items changed since. */
  redraw?: unknown;
}

/** Pictures being drawn now, so that asking twice at once pays once. */
const beingDrawn = new Map<string, Promise<OutfitPicture>>();

/** The picture of an outfit on a mannequin. Draws it the first time, and answers with the saved one after that. */
export async function getOutfitPicture(userId: string, { itemIds, redraw }: PictureRequest) {
  const items = requireOutfitItems(await db.getItemsByUser(userId), { itemIds }, 'visualize an outfit');
  const pieces = [...new Set(items)];

  const saved = await db.getOutfitPicture(userId, idsOf(pieces));
  const picture = saved && redraw !== true ? saved : await drawOnce(userId, pieces);

  const [{ imageUrl }] = await withPhotoLinks([picture as { imageUrl?: string }]);
  if (!imageUrl) {
    throw new RequestError(503, "We couldn't open the picture. It is saved, so please try again in a minute.");
  }
  return { imageUrl, isOutdated: picture.piecesDrawn !== describePieces(pieces) };
}

function drawOnce(userId: string, pieces: WardrobeItem[]): Promise<OutfitPicture> {
  const key = [userId, ...idsOf(pieces).sort()].join(' ');
  const inProgress = beingDrawn.get(key);
  if (inProgress) {
    return inProgress;
  }
  const drawing = draw(userId, pieces).finally(() => beingDrawn.delete(key));
  beingDrawn.set(key, drawing);
  return drawing;
}

async function draw(userId: string, pieces: WardrobeItem[]): Promise<OutfitPicture> {
  requireEnoughDetails(pieces);
  if (!(await countOutfitPicture(userId))) {
    throw new RequestError(429, "You've used all of today's new pictures. Pictures you already have still open.");
  }

  const bytes = await generatePicture(outfitPicturePrompt(pieces), OUTFIT_PICTURE);
  const picture: OutfitPicture = {
    imageUrl: await storePhoto({ bytes, contentType: 'image/webp' }, 'outfit.webp'),
    piecesDrawn: describePieces(pieces),
  };
  const replaced = await db.getOutfitPicture(userId, idsOf(pieces));
  await db.saveOutfitPicture(userId, idsOf(pieces), picture);
  await deletePhoto(replaced?.imageUrl);
  return picture;
}

function requireEnoughDetails(pieces: WardrobeItem[]): void {
  if (pieces.length > MAX_PIECES) {
    throw new RequestError(400, `An outfit can have up to ${MAX_PIECES} pieces.`);
  }
  const unclear = pieces.filter(piece => !canBeDrawn(piece)).map(piece => piece.title);
  if (unclear.length > 0) {
    throw new RequestError(
      422,
      `Add a color and a description to these first, so that we know what to draw: ${unclear.join(', ')}.`
    );
  }
}

/** Pictures of an item go when the item does. */
export async function deletePicturesWithItem(userId: string, itemId: string): Promise<void> {
  const imageUrls = await db.deletePicturesWithItem(userId, itemId);
  await Promise.all(imageUrls.map(deletePhoto));
}

const idsOf = (items: WardrobeItem[]): string[] => items.map(item => item.id);
