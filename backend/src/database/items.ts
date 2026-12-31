import type { WardrobeItem } from '../domain';
import { database } from './connection';
import { insertRows, readJson, readList, toJson, updateRow, type ColumnValues } from './rows';

const TEXT_COLUMNS = {
  title: 'title',
  category: 'category',
  subCategory: 'sub_category',
  brand: 'brand',
  description: 'description',
  imageUrl: 'image_url',
  productUrl: 'product_url',
  pattern: 'pattern',
  silhouette: 'silhouette',
  fit: 'fit',
  warmth: 'warmth',
  sheerness: 'sheerness',
  layering: 'layering',
  comfort: 'comfort',
  wearableWhen: 'wearable_when',
  careNotes: 'care_notes',
} as const;

const LIST_COLUMNS = {
  colors: 'color_palette',
  fabrics: 'fabric',
  likelyFabrics: 'likely_fabric',
  silhouettes: 'silhouettes',
  formalities: 'formalities',
  styleTags: 'style_tags',
  seasons: 'seasons',
  occasions: 'occasion_tags',
  discomforts: 'discomforts',
} as const;

type ItemDetails = Partial<Omit<WardrobeItem, 'id' | 'createdAt'>>;
type ItemRow = Record<string, string | null> & { id: string; user_id: string; created_at: string };

export type OwnedItem = WardrobeItem & { userId: string };

export async function getItemsByUser(userId: string): Promise<WardrobeItem[]> {
  const rows = await database.query<ItemRow>(
    'SELECT * FROM wardrobe_items WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(toItem);
}

/** What the user deleted from their wardrobe. Only for showing outfits that had these items. */
export async function getDeletedItems(userId: string): Promise<WardrobeItem[]> {
  const rows = await database.query<ItemRow>(
    'SELECT * FROM wardrobe_items WHERE user_id = $1 AND deleted_at IS NOT NULL',
    [userId]
  );
  return rows.map(toItem);
}

export async function getUserIdsWithItems(): Promise<string[]> {
  const rows = await database.query<{ user_id: string }>(
    'SELECT DISTINCT user_id FROM wardrobe_items WHERE deleted_at IS NULL'
  );
  return rows.map(row => row.user_id);
}

/** Every user's items that have a photo, also the deleted ones, because saved outfits still show those. */
export async function getAllItems(): Promise<WardrobeItem[]> {
  const rows = await database.query<ItemRow>(
    "SELECT * FROM wardrobe_items WHERE image_url IS NOT NULL AND image_url != ''"
  );
  return rows.map(toItem);
}

/** Null when the item was deleted. */
export async function getItemById(itemId: string): Promise<OwnedItem | null> {
  const [row] = await database.query<ItemRow>(
    'SELECT * FROM wardrobe_items WHERE id = $1 AND deleted_at IS NULL',
    [itemId]
  );
  return row ? { ...toItem(row), userId: row.user_id } : null;
}

export async function insertItem(item: WardrobeItem, userId: string): Promise<void> {
  await insertRows('wardrobe_items', [
    { id: item.id, user_id: userId, created_at: item.createdAt, ...toColumns(item) },
  ]);
}

/** Changes only the details that are given. One that is given as undefined is cleared. */
export async function updateItem(itemId: string, updates: ItemDetails): Promise<void> {
  await updateRow('wardrobe_items', itemId, toColumns(updates));
}

/** Returns false when the item is gone or has another photo by now. */
export async function replacePhoto(itemId: string, { from, to }: { from: string; to: string }): Promise<boolean> {
  const rows = await database.query(
    'UPDATE wardrobe_items SET image_url = $3 WHERE id = $1 AND image_url = $2 RETURNING id',
    [itemId, from, to]
  );
  return rows.length > 0;
}

/** Takes the item out of the wardrobe, and keeps its row for the outfits that had it. */
export async function deleteItem(itemId: string): Promise<void> {
  await updateRow('wardrobe_items', itemId, { deleted_at: new Date().toISOString() });
}

function toColumns(item: ItemDetails): ColumnValues {
  const columns: ColumnValues = {};
  for (const [field, column] of Object.entries(TEXT_COLUMNS)) {
    if (field in item) {
      columns[column] = item[field as keyof typeof TEXT_COLUMNS] || null;
    }
  }
  for (const [field, column] of Object.entries(LIST_COLUMNS)) {
    if (field in item) {
      columns[column] = toJson(item[field as keyof typeof LIST_COLUMNS]);
    }
  }
  if ('measurements' in item) {
    columns.measurements = toJson(item.measurements);
  }
  // `silhouette` is the older, single-value field. Keep it in step for code that still reads it.
  if (item.silhouettes && !item.silhouette) {
    columns.silhouette = item.silhouettes[0] ?? null;
  }
  return columns;
}

function toItem(row: ItemRow): WardrobeItem {
  const details: Record<string, unknown> = {};
  for (const [field, column] of Object.entries(TEXT_COLUMNS)) {
    details[field] = row[column] || undefined;
  }
  for (const [field, column] of Object.entries(LIST_COLUMNS)) {
    details[field] = row[column] ? readList(row[column]) : undefined;
  }
  details.measurements = readJson(row.measurements) ?? undefined;
  return { id: row.id, ...details, createdAt: row.created_at } as WardrobeItem;
}
