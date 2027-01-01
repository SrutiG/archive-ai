import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { keepNotesThatFit } from '../domain/changedOutfit';
import { parseStringList } from '../shared/formFields';
import { requireOutfitItems } from './outfitItems';

/** The pieces of the outfit that the user started from, also those deleted since. None when they changed no outfit. */
export async function findOriginalPieces(userId: string, changedFrom: unknown): Promise<WardrobeItem[]> {
  if (parseStringList(changedFrom).length === 0) return [];
  const [owned, deleted] = await Promise.all([db.getItemsByUser(userId), db.getDeletedItems(userId)]);
  return requireOutfitItems([...deleted, ...owned], { itemIds: changedFrom }, 'change an outfit');
}

/** What the stylist said about wearing these pieces, or else what still holds of what they said about the original. */
export async function getNotes(userId: string, pieces: WardrobeItem[], original: WardrobeItem[]): Promise<db.StylistNotes> {
  const own = await db.getStylistNotes(userId, idsOf(pieces));
  const hasOwn = own.justification || own.stylingSuggestions.length > 0 || own.worn?.length;
  if (hasOwn || original.length === 0) return own;
  return keepNotesThatFit(await db.getStylistNotes(userId, idsOf(original)), original, pieces);
}

const idsOf = (pieces: WardrobeItem[]): string[] => pieces.map(({ id }) => id);
