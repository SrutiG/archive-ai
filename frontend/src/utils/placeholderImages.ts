import { apiRequest } from './api';

const STOCK_PHOTO_TIMEOUT_MS = 10_000;
/** A new picture takes about five seconds to make, and longer when others are made first. */
const ASK_AGAIN_MS = 2_000;
const MAX_TRIES = 30;

/** One request for each type and color, shared by every item that needs it. */
const stockPhotos = new Map<string, Promise<string | null>>();

/** What decides which stock photo an item gets. */
export interface ClothingType {
  category: string;
  subCategory?: string;
  colors?: string[];
}

const stockPhotoPath = ({ category, subCategory, colors }: ClothingType): string => {
  const details = new URLSearchParams();
  if (subCategory) details.set('subcategory', subCategory);
  if (colors?.length) details.set('color', colors[0]);
  return `/api/stock-photo/${encodeURIComponent(category)}?${details}`;
};

/** Waits for a picture that is being made, because the one that stands in for it has another color. */
async function fetchStockPhotoUrl(address: string): Promise<string | null> {
  try {
    let url: string | null = null;
    for (let tries = 1; tries <= MAX_TRIES; tries++) {
      const response = await apiRequest(address, { signal: AbortSignal.timeout(STOCK_PHOTO_TIMEOUT_MS) });
      if (!response.ok) {
        return url;
      }
      const stockPhoto: { url: string | null; isBeingMade: boolean } = await response.json();
      if (!stockPhoto.isBeingMade) {
        return stockPhoto.url;
      }
      url = stockPhoto.url;
      await new Promise(resolve => setTimeout(resolve, ASK_AGAIN_MS));
    }
    return url;
  } catch (error) {
    console.warn('Could not load a stock photo:', error);
    return null;
  }
}

/** Shown until we know which picture to use, because a wrong one that is replaced looks like a mistake. */
export const BLANK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'%3E%3Cpath fill='%23f0f0f0' d='M0 0h1v1H0z'/%3E%3C/svg%3E";

/** The address of a picture of the same type and main color, or null if there is none. */
export function findStockPhoto(type: ClothingType, apiUrl: string): Promise<string | null> {
  const address = `${apiUrl}${stockPhotoPath(type)}`;
  const known = stockPhotos.get(address);
  if (known) {
    return known;
  }
  const request = fetchStockPhotoUrl(address);
  stockPhotos.set(address, request);
  return request;
}

/**
 * Maps wardrobe item categories to placeholder images in the static folder
 * This is a fallback when stock photos are not available
 */
export const getPlaceholderImage = (category: string): string => {
  const categoryMap: Record<string, string> = {
    'Tops': '/static/placeholder-women-tops-short-sleeve-crop.png',
    'Bottoms': '/static/placeholder-women-bottoms-pants.png',
    'Dresses': '/static/placeholder-women-bottoms-pants.png', // Using bottoms as fallback
    'Outerwear': '/static/placeholder-women-outerwear-blazer.png',
    'Shoes': '/static/placeholder-women-shoes-pumps.png',
    'Accessories': '/static/placeholder-women-accessories-jewelry-necklace-pendant.png',
    'Jewelry': '/static/placeholder-women-accessories-jewelry-necklace-pendant.png',
    'Bags': '/static/placeholder-women-accessories-bag.png',
    'Activewear': '/static/placeholder-women-tops-short-sleeve-crop.png', // Using tops as fallback
    'Underwear': '/static/placeholder-women-tops-short-sleeve-crop.png', // Using tops as fallback
    'Underwear & Sleepwear': '/static/placeholder-women-tops-short-sleeve-crop.png',
    'Swimwear': '/static/placeholder-women-tops-short-sleeve-crop.png',
  };

  return categoryMap[category] || '/static/placeholder-women-tops-short-sleeve-crop.png'; // Default fallback
};
