import { describeExamplePhoto } from '../domain/examplePhotos';
import { slugify } from '../domain/slugs';
import { RequestError } from '../shared/requestError';
import { findFileUrl, findNewestFileUrl, isSupabaseConfigured } from '../supabaseStorage';
import { isExamplePhotoBeingMade, makeExamplePhotoLater } from './examplePhotos';

/** The older photos are stored under a different name for this category. */
const DRESSES_FOLDER = 'Dresses & One-Pieces';

/** The subcategory whose photo stands for the whole category. */
const DEFAULT_SUBCATEGORIES: Record<string, string> = {
  Tops: 'tees',
  Bottoms: 'pants',
  [DRESSES_FOLDER]: 'dresses',
  Outerwear: 'blazer',
  Shoes: 'boots',
  Bags: 'tote',
  Accessories: 'belt',
  Jewelry: 'necklace',
  'Underwear & Sleepwear': 'underwear-and-sleepwear',
  Swimwear: 'swimwear',
};

interface StockPhoto {
  /** Null when there is no picture of this type yet. */
  url: string | null;
  /** The picture in the right color comes in a few seconds, so this one is not worth showing. */
  isBeingMade: boolean;
}

/**
 * A picture for an item without a photo, matching its type and color. If that picture has not been made
 * yet, this starts making it and answers with the older black one for the type.
 */
export async function getStockPhoto(category: string, subcategory?: string, color?: string): Promise<StockPhoto> {
  if (!isSupabaseConfigured()) {
    throw new RequestError(503, 'Supabase not configured');
  }
  const example = describeExamplePhoto(category, subcategory, color);
  // Asked before looking in storage, so that a picture finished in between is not missed
  const wasBeingMade = example !== undefined && isExamplePhotoBeingMade(example);
  const exampleUrl = example && (await findFileUrl(example.path));
  if (exampleUrl) {
    return { url: exampleUrl, isBeingMade: false };
  }
  const isBeingMade = wasBeingMade || (example !== undefined && makeExamplePhotoLater(example));
  const folderPath = olderPhotoFolder(category, subcategory);
  const url = await findNewestFileUrl(folderPath);
  if (!url && !isBeingMade) {
    throw new RequestError(404, 'No stock photos found', { folderPath });
  }
  return { url, isBeingMade };
}

function olderPhotoFolder(category: string, subcategory?: string): string {
  const photoCategory = category === 'Dresses' ? DRESSES_FOLDER : category;
  const photoSubcategory = subcategory || DEFAULT_SUBCATEGORIES[photoCategory] || 'other';
  return `${slugify(photoCategory)}-${slugify(photoSubcategory)}`;
}
