import { describeExamplePhoto } from '../domain/examplePhotos';
import { slugify } from '../domain/slugs';
import { RequestError } from '../shared/requestError';
import { findFileUrl, findNewestFileUrl, isSupabaseConfigured } from '../supabaseStorage';
import { makeExamplePhotoLater } from './examplePhotos';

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

/**
 * A picture for an item without a photo, matching its type and color. If that picture has not been made
 * yet, this starts making it and answers with the older black one for the type.
 */
export async function getStockPhotoUrl(category: string, subcategory?: string, color?: string): Promise<string> {
  if (!isSupabaseConfigured()) {
    throw new RequestError(503, 'Supabase not configured');
  }
  const example = describeExamplePhoto(category, subcategory, color);
  const exampleUrl = example && (await findFileUrl(example.path));
  if (exampleUrl) {
    return exampleUrl;
  }
  if (example) {
    makeExamplePhotoLater(example);
  }
  return getOlderPhotoUrl(category, subcategory);
}

async function getOlderPhotoUrl(category: string, subcategory?: string): Promise<string> {
  const photoCategory = category === 'Dresses' ? DRESSES_FOLDER : category;
  const photoSubcategory = subcategory || DEFAULT_SUBCATEGORIES[photoCategory] || 'other';
  const folderPath = `${slugify(photoCategory)}-${slugify(photoSubcategory)}`;

  const url = await findNewestFileUrl(folderPath);
  if (!url) {
    throw new RequestError(404, 'No stock photos found', { folderPath });
  }
  return url;
}
