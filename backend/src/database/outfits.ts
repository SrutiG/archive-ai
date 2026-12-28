import type { SavedOutfit } from '../domain';
import type { StyleMetrics } from '../styleMetricsTypes';
import { database } from './connection';
import { deleteRow, insertRows, readJson, readList, toJson, updateRow } from './rows';

interface OutfitRow {
  id: string;
  item_ids: string | null;
  item_titles: string;
  prompt: string | null;
  notes: string | null;
  justification: string | null;
  styling_suggestions: string | null;
  style_metrics: unknown;
  works_without_hair_or_makeup: boolean | null;
  saved: boolean;
  created_at: string;
}

/** The outfits that the user saved. */
export async function getSavedOutfits(userId: string): Promise<SavedOutfit[]> {
  const rows = await database.query<OutfitRow>(
    'SELECT * FROM saved_outfits WHERE user_id = $1 AND saved ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(toOutfit);
}

/** Includes the hidden copies that feedback refers to. */
export async function getAllUserOutfits(userId: string): Promise<SavedOutfit[]> {
  const rows = await database.query<OutfitRow>(
    'SELECT * FROM saved_outfits WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(toOutfit);
}

export async function insertSavedOutfit(userId: string, outfit: SavedOutfit): Promise<void> {
  await insertRows('saved_outfits', [
    {
      id: outfit.id,
      user_id: userId,
      item_ids: toJson(outfit.itemIds),
      item_titles: toJson(outfit.itemTitles),
      prompt: outfit.prompt,
      notes: outfit.notes,
      justification: outfit.justification,
      styling_suggestions: toJson(outfit.stylingSuggestions),
      style_metrics: toJson(outfit.styleMetrics),
      saved: outfit.saved,
      created_at: outfit.createdAt,
    },
  ]);
}

export async function deleteSavedOutfit(outfitId: string): Promise<void> {
  await deleteRow('saved_outfits', outfitId);
}

export async function updateSavedOutfitStyleMetrics(id: string, metrics: StyleMetrics | null): Promise<void> {
  await updateRow('saved_outfits', id, { style_metrics: toJson(metrics) });
}

export async function updateSavedOutfitSavedFlag(id: string, saved: boolean): Promise<void> {
  await updateRow('saved_outfits', id, { saved });
}

export async function updateWorksWithoutHairOrMakeup(id: string, works: boolean): Promise<void> {
  await updateRow('saved_outfits', id, { works_without_hair_or_makeup: works });
}

function toOutfit(row: OutfitRow): SavedOutfit {
  return {
    id: row.id,
    itemIds: readList(row.item_ids),
    itemTitles: readList(row.item_titles),
    prompt: row.prompt || undefined,
    notes: row.notes || undefined,
    justification: row.justification || undefined,
    stylingSuggestions: row.styling_suggestions ? readList(row.styling_suggestions) : undefined,
    styleMetrics: readJson<StyleMetrics>(row.style_metrics),
    worksWithoutHairOrMakeup: row.works_without_hair_or_makeup ?? undefined,
    createdAt: row.created_at,
    saved: row.saved,
  };
}
