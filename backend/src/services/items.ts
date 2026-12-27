import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import type { ProductListing, WardrobeItem } from '../domain';
import { findCategoryInText, findCategoryInTitle } from '../domain/categoryKeywords';
import { formatQuickEntryTitle, normalizeTitleKey } from '../domain/titles';
import { RequestError } from '../shared/requestError';
import { resolveSubCategory } from '../wardrobeSubcategories';
import { extractAttributesFromDescription, type ExtractedAttributes } from './attributeExtraction';
import { readItemAttributes, readMeasurements, withoutBlanks, type ItemAttributes } from './itemAttributes';
import { extractItemMetadata } from './itemMetadata';
import { generateWardrobeItemsFromText, type GeneratedWardrobeDraftItem } from './quickEntry';
import { deletePhoto, externalImageUrl, storePhoto, withPhotoLinks } from './photos';

const MAX_PRODUCT_TITLE_LENGTH = 150;
const MAX_PRODUCT_DESCRIPTION_LENGTH = 2_000;
const DEFAULT_PRODUCT_CATEGORY = 'Tops';

type Photo = Express.Multer.File | undefined;

/** What the browser gets back. `aiWarning` says when details come from keyword matching alone. */
type CreatedItem = WardrobeItem & { aiWarning?: string };

export type ProductMetadata = Omit<Awaited<ReturnType<typeof extractItemMetadata>>, 'aiWarning'>;

export async function listItems(userId: string): Promise<WardrobeItem[]> {
  return withPhotoLinks(await db.getItemsByUser(userId));
}

export async function getOwnItem(userId: string, itemId: string): Promise<WardrobeItem> {
  const item = await db.getItemById(itemId);
  if (!item || item.userId !== userId) {
    throw new RequestError(404, 'Item not found');
  }
  return item;
}

export async function createItem(
  userId: string,
  form: Record<string, any>,
  photo: Photo
): Promise<CreatedItem> {
  const { title, category, description } = form;
  requireTitleAndCategory(title, category);

  const attributes = readItemAttributes(form);
  const { aiWarning, ...detected } = await detectMissingAttributes(form, attributes);

  const item: WardrobeItem = {
    id: uuidv4(),
    title,
    category,
    subCategory: resolveSubCategory(category, form.subCategory, title, description),
    description: description || undefined,
    imageUrl: photo && (await storePhoto(photo)),
    measurements: readMeasurements(form.measurements),
    createdAt: new Date().toISOString(),
    ...asItemAttributes(detected),
    ...withoutBlanks(attributes),
  };
  await db.insertItem(item, userId);
  const [created] = await withPhotoLinks([item]);
  return { ...created, aiWarning };
}

export async function updateItem(
  userId: string,
  itemId: string,
  form: Record<string, any>,
  photo: Photo
): Promise<WardrobeItem> {
  const existing = await getOwnItem(userId, itemId);
  const title = form.title || existing.title;
  const category = form.category || existing.category;
  requireTitleAndCategory(title, category);

  const keptPhoto = form.removePhoto === 'true' ? undefined : existing.imageUrl;
  const updates: Partial<WardrobeItem> = {
    title,
    category,
    description: form.description === undefined ? existing.description : form.description || undefined,
    measurements: readMeasurements(form.measurements) ?? existing.measurements,
    imageUrl: photo ? await storePhoto(photo) : keptPhoto,
    ...readItemAttributes(form),
  };
  const subCategory = resolveSubCategory(
    category,
    form.subCategory,
    title,
    form.description || existing.description
  );
  if (subCategory) {
    updates.subCategory = subCategory;
  }

  await db.updateItem(itemId, updates);
  if (updates.imageUrl !== existing.imageUrl) {
    await deletePhoto(existing.imageUrl);
  }
  const [updated] = await withPhotoLinks([await getOwnItem(userId, itemId)]);
  return updated;
}

export async function deleteItem(userId: string, itemId: string): Promise<void> {
  const item = await getOwnItem(userId, itemId);
  await deletePhoto(item.imageUrl);
  await db.deleteItem(itemId);
}

/** Turns a free-text list of clothes into items, skipping any that the user already has. */
export async function createItemsFromText(userId: string, text: string) {
  const drafts = await generateWardrobeItemsFromText(text);
  if (drafts.length === 0) {
    throw new RequestError(422, 'We could not identify any wardrobe items. Try listing each item separately.');
  }

  const existingItems: WardrobeItem[] = await db.getItemsByUser(userId);
  const knownTitles = new Set(existingItems.map(item => normalizeTitleKey(item.title)));
  const createdItems: WardrobeItem[] = [];
  const skippedTitles: string[] = [];
  let aiWarning: string | undefined;

  for (const draft of drafts) {
    const title = formatQuickEntryTitle(draft.title);
    if (!title || knownTitles.has(normalizeTitleKey(title))) {
      skippedTitles.push(title || draft.title);
      continue;
    }
    const created = await createItemFromDraft(userId, { ...draft, title });
    aiWarning ??= created.aiWarning;
    createdItems.push(created.item);
    knownTitles.add(normalizeTitleKey(title));
  }

  if (createdItems.length === 0) {
    throw new RequestError(422, 'All of those items already exist in your wardrobe.', { skippedTitles });
  }
  return { createdItems, skippedTitles: skippedTitles.length > 0 ? skippedTitles : undefined, aiWarning };
}

async function createItemFromDraft(userId: string, draft: GeneratedWardrobeDraftItem) {
  const { title, category, description } = draft;
  const { aiWarning, ...detected } = await extractAttributesFromDescription(description, title, category);

  const item: WardrobeItem = {
    id: uuidv4(),
    title,
    category,
    subCategory: resolveSubCategory(category, undefined, title, description),
    description,
    createdAt: new Date().toISOString(),
    ...asItemAttributes(detected),
  };
  await db.insertItem(item, userId);
  return { item, aiWarning };
}

/** Adds a product search result. Works out its details with AI unless the browser already has them. */
export async function createItemFromProduct(
  userId: string,
  product: ProductListing,
  knownMetadata?: ProductMetadata
): Promise<CreatedItem> {
  const title = shorten(product.title, MAX_PRODUCT_TITLE_LENGTH);
  if (!title) {
    throw new RequestError(400, 'Product data is required');
  }
  const description = shorten(product.description, MAX_PRODUCT_DESCRIPTION_LENGTH);
  const brand = shorten(product.brand, MAX_PRODUCT_TITLE_LENGTH);
  const imageUrl = externalImageUrl(product.imageUrl);
  const metadata: Awaited<ReturnType<typeof extractItemMetadata>> =
    knownMetadata ?? (await extractItemMetadata(title, description, imageUrl));
  const category =
    metadata.category ||
    product.category ||
    findCategoryInTitle(title) ||
    findCategoryInText(description) ||
    DEFAULT_PRODUCT_CATEGORY;

  const item: WardrobeItem = {
    id: uuidv4(),
    title,
    category,
    subCategory: resolveSubCategory(category, metadata.subCategory, title, description),
    description: description || undefined,
    imageUrl,
    measurements: metadata.measurements,
    createdAt: new Date().toISOString(),
    ...asItemAttributes({
      brand,
      colors: metadata.colors,
      fabrics: metadata.fabrics,
      pattern: metadata.pattern,
      silhouettes: metadata.silhouettes,
      silhouette: metadata.silhouettes?.[0],
      fit: metadata.fit,
      warmth: metadata.warmth,
      sheerness: metadata.sheerness,
      formalities: metadata.formalities,
      styleTags: metadata.styleTags,
      seasons: metadata.seasons,
      occasions: metadata.occasions,
    }),
  };
  await db.insertItem(item, userId);
  return { ...item, aiWarning: metadata.aiWarning };
}

/** Shops and browsers send these, so they may not even be text. */
const shorten = (value: unknown, maxLength: number): string | undefined =>
  typeof value === 'string' ? value.slice(0, maxLength) : undefined;

function requireTitleAndCategory(title: unknown, category: unknown): void {
  if (!title) {
    throw new RequestError(400, 'Title is required');
  }
  if (!category) {
    throw new RequestError(400, 'Category is required');
  }
}

/** Reads the description for details that the form left out. Costs an AI call, so only when needed. */
async function detectMissingAttributes(
  form: Record<string, any>,
  sent: ItemAttributes
): Promise<ExtractedAttributes> {
  const detectable = ['colors', 'fabrics', 'pattern', 'fit', 'warmth', 'sheerness', 'silhouettes'] as const;
  const isComplete = detectable.every(field => field in sent);
  if (!form.description || isComplete) {
    return {};
  }
  return extractAttributesFromDescription(form.description, form.title, form.category);
}

/** AI answers and shops give plain strings. This is the one place where they are taken as our option types. */
function asItemAttributes(values: Record<string, string | string[] | undefined>): Partial<ItemAttributes> {
  return withoutBlanks(values) as Partial<ItemAttributes>;
}
