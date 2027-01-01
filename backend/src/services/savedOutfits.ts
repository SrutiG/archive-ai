import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { SavedOutfit, WardrobeItem, WornPiece } from '../domain';
import { parseStringList, parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';
import { computeMetricsFromWardrobeItems } from '../styleMetrics';
import type { StyleMetrics } from '../styleMetricsTypes';
import { findOriginalPieces, getNotes } from './changedOutfits';
import { createReferenceRefresher, requireOutfitItems, type ItemReferences } from './outfitItems';
import { addGuides } from './outfitGenerators';
import { createPictureFinder } from './outfitPictures';
import { withPhotoLinks } from './photos';

interface OutfitToSave extends ItemReferences {
  prompt?: string;
  notes?: string;
  justification?: unknown;
  stylingSuggestions?: unknown;
  worn?: unknown;
  hairTip?: unknown;
  styleMetrics?: StyleMetrics;
  /** The items of the outfit that the user changed into this one. What the stylist said about it then comes from there. */
  changedFrom?: unknown;
}

interface ListedOutfit extends SavedOutfit {
  /** Only if the user has visualized this outfit. */
  pictureUrl?: string;
  /** The pieces that the user has deleted from the wardrobe since. */
  deletedItems: WardrobeItem[];
}

export async function listSavedOutfits(userId: string): Promise<ListedOutfit[]> {
  const outfits: SavedOutfit[] = await db.getSavedOutfits(userId);
  const items = await db.getItemsByUser(userId);
  const deletedItems = await findDeletedPieces(userId, outfits);
  const refresh = createReferenceRefresher([...deletedItems, ...items]);
  const findPicture = await createPictureFinder(userId);
  return outfits.map(outfit => ({
    ...outfit,
    ...refresh(outfit),
    worn: outfit.worn && addGuides(outfit.worn, items),
    pictureUrl: findPicture(outfit.itemIds),
    deletedItems: deletedItems.filter(({ id }) => outfit.itemIds.includes(id)),
  }));
}

async function findDeletedPieces(userId: string, outfits: SavedOutfit[]): Promise<WardrobeItem[]> {
  const pieceIds = new Set(outfits.flatMap(({ itemIds }) => itemIds));
  const deletedItems = await db.getDeletedItems(userId);
  return withPhotoLinks(deletedItems.filter(({ id }) => pieceIds.has(id)));
}

export async function saveOutfit(userId: string, request: OutfitToSave): Promise<SavedOutfit> {
  const items = requireOutfitItems(await db.getItemsByUser(userId), request, 'save an outfit');
  const original = await findOriginalPieces(userId, request.changedFrom);
  const { styleMetrics } = request;

  const outfit: SavedOutfit = {
    id: uuidv4(),
    itemIds: items.map(item => item.id),
    itemTitles: items.map(item => item.title),
    createdAt: new Date().toISOString(),
    prompt: request.prompt || undefined,
    notes: request.notes || undefined,
    ...(original.length > 0 ? await getNotes(userId, items, original) : parseNotes(request)),
    styleMetrics:
      styleMetrics && typeof styleMetrics === 'object' ? styleMetrics : computeMetricsFromWardrobeItems(items),
    saved: true,
  };
  await db.insertSavedOutfit(userId, outfit);
  return { ...outfit, worn: outfit.worn && addGuides(outfit.worn, items) };
}

const parseNotes = ({ justification, stylingSuggestions, worn, hairTip }: OutfitToSave): db.StylistNotes => ({
  justification: parseText(justification) || undefined,
  stylingSuggestions: parseStringList(stylingSuggestions),
  worn: parseWornPieces(worn),
  hairTip: parseText(hairTip) || undefined,
});

function parseWornPieces(value: unknown): WornPiece[] {
  const pieces: Partial<Record<keyof WornPiece, unknown>>[] = Array.isArray(value) ? value.filter(Boolean) : [];
  return pieces
    .map(({ itemId, how }) => ({ itemId: parseText(itemId), how: parseText(how) }))
    .filter(({ itemId, how }) => itemId && how);
}

export async function deleteSavedOutfit(userId: string, outfitId: string): Promise<void> {
  const outfits: SavedOutfit[] = await db.getSavedOutfits(userId);
  if (!outfits.some(outfit => outfit.id === outfitId)) {
    throw new RequestError(404, 'Outfit not found');
  }
  await db.deleteSavedOutfit(outfitId);
}
