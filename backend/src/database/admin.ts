import type {
  AdminGeneratedOutfitRecord,
  AdminOutfitItemSummary,
  AdminWardrobeItem,
  OutfitTrainingRecord,
} from '../adminTypes';
import type { StyleMetrics } from '../styleMetricsTypes';
import { database } from './connection';
import { deleteRow, insertRows, readJson, readList, toJson, updateRow } from './rows';

interface AdminItemRow {
  id: string;
  title: string;
  description: string | null;
  brand: string | null;
  category: string;
  sub_category: string | null;
  colors: string | null;
  fabrics: string | null;
  pattern: string | null;
  silhouettes: string | null;
  fit: string | null;
  formalities: string | null;
  style_tags: string | null;
  seasons: string | null;
  occasions: string | null;
  care_notes: string | null;
  image_url: string | null;
  created_at: string;
}

interface AdminOutfitRow {
  id: string;
  item_ids: string;
  item_titles: string;
  items: string;
  prompt: string | null;
  context: string | null;
  justification: string | null;
  styling_suggestions: string | null;
  evaluation: string | null;
  status: AdminGeneratedOutfitRecord['status'];
  style_metrics: unknown;
  created_at: string;
}

interface TrainingRow {
  id: string;
  item_ids: string;
  item_titles: string;
  prompt: string | null;
  context: string | null;
  styling_notes: string | null;
  feedback_type: OutfitTrainingRecord['feedbackType'];
  feedback_comment: string | null;
  anchor_item_id: string | null;
  generation_metadata: string | null;
  created_at: string;
}

export async function getAdminWardrobeItems(): Promise<AdminWardrobeItem[]> {
  const rows = await database.query<AdminItemRow>('SELECT * FROM admin_wardrobe_items ORDER BY created_at DESC');
  return rows.map(row => ({
    id: row.id,
    title: row.title,
    description: row.description || undefined,
    brand: row.brand || undefined,
    category: row.category,
    subCategory: row.sub_category || undefined,
    colors: readList(row.colors),
    fabrics: readList(row.fabrics),
    pattern: row.pattern || undefined,
    silhouettes: readList(row.silhouettes),
    fit: row.fit || undefined,
    formalities: readList(row.formalities),
    styleTags: readList(row.style_tags),
    seasons: readList(row.seasons),
    occasions: readList(row.occasions),
    careNotes: row.care_notes || undefined,
    imageUrl: row.image_url || undefined,
    createdAt: row.created_at,
  }));
}

export async function insertAdminWardrobeItems(items: AdminWardrobeItem[]): Promise<void> {
  const rows = items.map(item => ({
    id: item.id,
    title: item.title,
    description: item.description,
    brand: item.brand,
    category: item.category,
    sub_category: item.subCategory,
    colors: toJson(item.colors),
    fabrics: toJson(item.fabrics),
    pattern: item.pattern,
    silhouettes: toJson(item.silhouettes),
    fit: item.fit,
    formalities: toJson(item.formalities),
    style_tags: toJson(item.styleTags),
    seasons: toJson(item.seasons),
    occasions: toJson(item.occasions),
    care_notes: item.careNotes,
    image_url: item.imageUrl,
    created_at: item.createdAt,
  }));
  await insertRows('admin_wardrobe_items', rows);
}

export async function clearAdminWardrobeItems(): Promise<void> {
  await database.query('DELETE FROM admin_wardrobe_items');
}

export async function listAdminGeneratedOutfits(): Promise<AdminGeneratedOutfitRecord[]> {
  const rows = await database.query<AdminOutfitRow>('SELECT * FROM admin_generated_outfits ORDER BY created_at DESC');
  return rows.map(row => ({
    id: row.id,
    itemIds: readList(row.item_ids),
    itemTitles: readList(row.item_titles),
    items: readJson<AdminOutfitItemSummary[]>(row.items) ?? [],
    prompt: row.prompt || undefined,
    context: row.context || undefined,
    justification: row.justification ?? '',
    stylingSuggestions: readList(row.styling_suggestions),
    evaluation: readJson<AdminGeneratedOutfitRecord['evaluation']>(row.evaluation),
    status: row.status,
    styleMetrics: readJson<StyleMetrics>(row.style_metrics),
    createdAt: row.created_at,
  }));
}

/** Saves the outfits. One that was saved before is replaced. */
export async function insertAdminGeneratedOutfits(outfits: AdminGeneratedOutfitRecord[]): Promise<void> {
  const rows = outfits.map(outfit => ({
    id: outfit.id,
    item_ids: toJson(outfit.itemIds),
    item_titles: toJson(outfit.itemTitles),
    items: toJson(outfit.items),
    prompt: outfit.prompt,
    context: outfit.context,
    justification: outfit.justification,
    styling_suggestions: toJson(outfit.stylingSuggestions),
    evaluation: toJson(outfit.evaluation),
    status: outfit.status,
    style_metrics: toJson(outfit.styleMetrics),
    created_at: outfit.createdAt,
  }));
  await insertRows('admin_generated_outfits', rows, { replaceOn: 'id' });
}

export async function updateAdminGeneratedOutfitStyleMetrics(
  id: string,
  metrics: StyleMetrics | null
): Promise<void> {
  await updateRow('admin_generated_outfits', id, { style_metrics: toJson(metrics) });
}

export async function deleteAdminGeneratedOutfit(id: string): Promise<void> {
  await deleteRow('admin_generated_outfits', id);
}

export async function listOutfitTrainingData(limit = 50, offset = 0): Promise<OutfitTrainingRecord[]> {
  const rows = await database.query<TrainingRow>(
    'SELECT * FROM outfit_training_data ORDER BY created_at DESC LIMIT $1 OFFSET $2',
    [limit, offset]
  );
  return rows.map(row => ({
    id: row.id,
    itemIds: readList(row.item_ids),
    itemTitles: readList(row.item_titles),
    prompt: row.prompt || undefined,
    context: row.context || undefined,
    stylingNotes: row.styling_notes || undefined,
    feedbackType: row.feedback_type,
    feedbackComment: row.feedback_comment || undefined,
    anchorItemId: row.anchor_item_id,
    generationMetadata: readJson<Record<string, unknown>>(row.generation_metadata),
    createdAt: row.created_at,
  }));
}

export async function insertOutfitTrainingRecord(record: OutfitTrainingRecord): Promise<void> {
  await insertRows('outfit_training_data', [
    {
      id: record.id,
      item_ids: toJson(record.itemIds),
      item_titles: toJson(record.itemTitles),
      prompt: record.prompt,
      context: record.context,
      styling_notes: record.stylingNotes,
      feedback_type: record.feedbackType,
      feedback_comment: record.feedbackComment,
      anchor_item_id: record.anchorItemId,
      generation_metadata: toJson(record.generationMetadata),
      created_at: record.createdAt,
    },
  ]);
}

export async function deleteOutfitTrainingRecord(id: string): Promise<void> {
  await deleteRow('outfit_training_data', id);
}

export async function clearOutfitTrainingData(): Promise<void> {
  await database.query('DELETE FROM outfit_training_data');
}
