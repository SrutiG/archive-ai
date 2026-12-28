import { apiPost } from './api';
import { readAnswer, toFoundItem, type FoundItem } from './findItems';
import type { ItemFormValues } from './itemForm';

/** A shop's listing that could be the user's piece. */
export interface ShopVersion {
  title: string;
  brand?: string;
  imageUrl: string;
  productUrl?: string;
}

/** What to search for. The brand narrows it down the most. */
export function describePiece({ title, brand }: ItemFormValues): string {
  return title.toLowerCase().includes(brand.toLowerCase()) ? title : `${brand} ${title}`;
}

export async function findShopVersions(description: string, difference: string): Promise<ShopVersion[]> {
  const response = await apiPost('/api/found-items/shop-versions', { description, difference });
  if (!response.ok) {
    throw new Error(`The search failed with status ${response.status}`);
  }
  return (await response.json()).versions;
}

/** Fills in the photo and what else the listing tells. What the user or the first look already said stays. */
export async function fillInFromVersion(item: FoundItem, version: ShopVersion): Promise<FoundItem> {
  const [answer] = await readAnswer(apiPost('/api/found-items/from-version', { version }));
  const listed = toFoundItem(answer);
  const isBlank = (value: ItemFormValues[keyof ItemFormValues]) => Object.keys(value).length === 0;
  const known = Object.fromEntries(Object.entries(item.values).filter(([, value]) => !isBlank(value)));
  const values: ItemFormValues = { ...listed.values, ...known };
  const isMaterialKnown = item.values.fabrics.length > 0 && !item.isMaterialGuessed;
  const useListedMaterial = !isMaterialKnown && listed.values.fabrics.length > 0;
  return {
    ...item,
    values: useListedMaterial ? { ...values, fabrics: listed.values.fabrics } : values,
    isMaterialGuessed: useListedMaterial ? listed.isMaterialGuessed : item.isMaterialGuessed,
    imageUrl: version.imageUrl,
  };
}
