import type { WardrobeItem } from '../App';

/** How to say which details a listing filled in, in the order to say them. */
const DETAIL_NAMES = {
  imageUrl: 'photo',
  productUrl: 'link to the shop',
  brand: 'brand',
  description: 'description',
  colors: 'colors',
  fabrics: 'fabrics',
  pattern: 'pattern',
  silhouettes: 'silhouette',
  fit: 'fit',
  warmth: 'warmth',
  sheerness: 'how see-through it is',
  formalities: 'formality',
  styleTags: 'style',
  seasons: 'seasons',
  occasions: 'occasions',
} satisfies Partial<Record<keyof WardrobeItem, string>>;

const FIELDS = Object.keys(DETAIL_NAMES) as Array<keyof typeof DETAIL_NAMES>;

export function describeFilled(filled: string[], title: string): string {
  const names = FIELDS.filter(field => filled.includes(field)).map(field => DETAIL_NAMES[field]);
  return names.length > 0 ? `Added to ${title}: ${names.join(', ')}.` : `Thanks. ${title} already had everything.`;
}

/** The details that an item has now and did not have before. */
export const listFilled = (before: WardrobeItem, after: WardrobeItem): string[] =>
  FIELDS.filter(field => !before[field]?.length && after[field]?.length);
