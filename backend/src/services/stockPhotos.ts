import { slugify } from '../domain/slugs';
import { RequestError } from '../shared/requestError';
import { findNewestFileUrl, isSupabaseConfigured } from '../supabaseStorage';

/** Stock photos are stored under a different name for this category. */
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

export async function getStockPhotoUrl(category: string, subcategory?: string): Promise<string> {
  if (!isSupabaseConfigured()) {
    throw new RequestError(503, 'Supabase not configured');
  }
  const photoCategory = category === 'Dresses' ? DRESSES_FOLDER : category;
  const photoSubcategory = subcategory || DEFAULT_SUBCATEGORIES[photoCategory] || 'other';
  const folderPath = `${slugify(photoCategory)}-${slugify(photoSubcategory)}`;

  const url = await findNewestFileUrl(folderPath);
  if (!url) {
    throw new RequestError(404, 'No stock photos found', { folderPath });
  }
  return url;
}
