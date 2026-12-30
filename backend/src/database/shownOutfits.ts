import { v4 as uuidv4 } from 'uuid';
import type { SeenOutfit, WardrobeItem, WornPiece } from '../domain';
import { database } from './connection';
import { insertRows, readJson, readList, toJson } from './rows';

/** What the stylist told the user about an outfit. */
export interface StylistNotes {
  justification?: string;
  stylingSuggestions: string[];
  worn?: WornPiece[];
  hairTip?: string;
}

interface OutfitToShow extends StylistNotes {
  itemIds: string[];
  /** The items as they are now. Their details change later, and then nobody could tell what the stylist knew. */
  pieces?: WardrobeItem[];
}

interface OutfitSetRecord {
  id: string;
  prompt?: string;
  comfort?: string;
  selectedItemIds: string[];
  /** The temperature that the stylist read in the request. */
  fahrenheit: number | null;
  model: string;
  appVersion?: string;
  /** What the AI suggested and the user never saw. */
  leftOut: OutfitToShow[];
}

export async function insertOutfitSet(userId: string, set: OutfitSetRecord): Promise<void> {
  await insertRows('outfit_sets', [
    {
      id: set.id,
      user_id: userId,
      prompt: set.prompt,
      comfort: set.comfort,
      selected_item_ids: toJson(set.selectedItemIds),
      fahrenheit: set.fahrenheit,
      model: set.model,
      app_version: set.appVersion,
      left_out: toJson(set.leftOut),
      created_at: new Date().toISOString(),
    },
  ]);
}

/** The outfits that the user was shown last, newest first. */
export async function getSeenOutfits(userId: string, limit: number): Promise<SeenOutfit[]> {
  const rows = await database.query<{ item_ids: string; worn: string | null }>(
    'SELECT item_ids, worn FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
    [userId, limit]
  );
  return rows.map(row => ({ itemIds: readList(row.item_ids), worn: readJson<WornPiece[]>(row.worn) ?? [] }));
}

export async function insertShownOutfits(userId: string, outfits: OutfitToShow[], set?: { id: string; prompt?: string }): Promise<void> {
  const createdAt = new Date().toISOString();
  await insertRows(
    'shown_outfits',
    outfits.map(({ itemIds, pieces, justification, stylingSuggestions, worn, hairTip }) => ({
      id: uuidv4(),
      user_id: userId,
      set_id: set?.id,
      item_ids: toJson(itemIds),
      item_titles: toJson(pieces?.map(({ title }) => title)),
      pieces: toJson(pieces),
      prompt: set?.prompt,
      justification,
      styling_suggestions: toJson(stylingSuggestions),
      worn: toJson(worn),
      hair_tip: hairTip,
      created_at: createdAt,
    }))
  );
}

export interface ShownOutfit {
  id: string;
  itemIds: string[];
  /** Empty for outfits from before 2026-12-31. */
  itemTitles: string[];
  prompt?: string;
  justification?: string;
  stylingSuggestions: string[];
  hairTip?: string;
  createdAt: string;
}

/** Every outfit that the app made for the user, newest first. */
export async function getShownOutfits(userId: string): Promise<ShownOutfit[]> {
  const rows = await database.query<Record<'id' | 'item_ids' | 'created_at', string> & Record<'item_titles' | 'prompt' | 'justification' | 'styling_suggestions' | 'hair_tip', string | null>>(
    `SELECT id, item_ids, item_titles, prompt, justification, styling_suggestions, hair_tip, created_at
     FROM shown_outfits WHERE user_id = $1 ORDER BY created_at DESC, id`,
    [userId]
  );
  return rows.map(row => ({
    id: row.id,
    itemIds: readList(row.item_ids),
    itemTitles: readList(row.item_titles),
    prompt: row.prompt ?? undefined,
    justification: row.justification ?? undefined,
    stylingSuggestions: readList(row.styling_suggestions),
    hairTip: row.hair_tip ?? undefined,
    createdAt: row.created_at,
  }));
}

/** What the stylist last said about wearing exactly these pieces, in any order. Empty when the user put them together. */
export async function getStylistNotes(userId: string, itemIds: string[]): Promise<StylistNotes> {
  const [row] = await database.query<{ justification: string | null; styling_suggestions: string; worn: string | null; hair_tip: string | null }>(
    `SELECT justification, styling_suggestions, worn, hair_tip FROM (
       SELECT user_id, item_ids, justification, styling_suggestions, worn, hair_tip, created_at FROM shown_outfits
       UNION ALL
       SELECT user_id, item_ids, justification, styling_suggestions, worn, hair_tip, created_at FROM saved_outfits
     ) AS outfits
     WHERE user_id = $1 AND styling_suggestions IS NOT NULL
       AND item_ids::jsonb @> $2::jsonb AND item_ids::jsonb <@ $2::jsonb
     ORDER BY created_at DESC LIMIT 1`,
    [userId, toJson(itemIds)]
  );
  return {
    justification: row?.justification ?? undefined,
    stylingSuggestions: row ? readList(row.styling_suggestions) : [],
    worn: readJson<WornPiece[]>(row?.worn) ?? undefined,
    hairTip: row?.hair_tip ?? undefined,
  };
}
