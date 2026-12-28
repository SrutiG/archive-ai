import type { WardrobeItem } from '../App';
import { apiPost, apiUpload } from './api';
import { readAnswer, toFoundItem, type FoundItem } from './findItems';
import type { ItemFormValues } from './itemForm';
import { readJson } from './readJson';

/** A shop's listing that could be the user's piece. */
export interface ShopVersion {
  title: string;
  brand?: string;
  imageUrl: string;
  productUrl?: string;
}

/** What to search for. The brand narrows it down the most. */
export function describePiece({ title, brand = '' }: { title: string; brand?: string }): string {
  return title.toLowerCase().includes(brand.toLowerCase()) ? title : `${brand} ${title}`;
}

export async function findShopVersions(description: string, difference: string): Promise<ShopVersion[]> {
  const { versions } = await readJson<{ versions: ShopVersion[] }>(
    apiPost('/api/found-items/shop-versions', { description, difference })
  );
  return versions;
}

/** Reads the details on the listing that the user picked. */
export async function readVersion(version: ShopVersion): Promise<FoundItem> {
  const [answer] = await readAnswer(apiPost('/api/found-items/from-version', { version }));
  return { ...toFoundItem(answer), imageUrl: version.imageUrl };
}

const isBlank = (value: ItemFormValues[keyof ItemFormValues]) => Object.keys(value).length === 0;

/** A list repeats the name as the description when the user said nothing more. */
const isOnlyTitle = ({ title, description }: ItemFormValues) =>
  description.replace(/\.$/, '').toLowerCase() === title.toLowerCase();

/** Fills in the photo and what else the listing tells. What the user or the first look already said stays. */
export function fillInFromListing(item: FoundItem, listed: FoundItem): FoundItem {
  const known = Object.fromEntries(Object.entries(item.values).filter(([, value]) => !isBlank(value)));
  const values: ItemFormValues = {
    ...listed.values,
    ...known,
    // The page that the photo is from, also when the piece had another one
    productUrl: listed.values.productUrl || item.values.productUrl,
  };
  if (isOnlyTitle(item.values) && listed.values.description) {
    values.description = listed.values.description;
  }
  if (!item.values.subCategory || item.values.subCategory === 'Other') {
    // The name alone did not tell what kind of piece this is, so the category was a guess too
    values.category = listed.values.category;
    values.subCategory = listed.values.subCategory;
  }
  const isMaterialKnown = item.values.fabrics.length > 0 && !item.isMaterialGuessed;
  const useListedMaterial = !isMaterialKnown && listed.values.fabrics.length > 0;
  return {
    ...item,
    values: useListedMaterial ? { ...values, fabrics: listed.values.fabrics } : values,
    isMaterialGuessed: useListedMaterial ? listed.isMaterialGuessed : item.isMaterialGuessed,
    imageUrl: listed.imageUrl,
  };
}

/** Fills in a piece that is already in the wardrobe. The server keeps what the piece already has. */
export const saveVersion = (itemId: string, version: ShopVersion) =>
  readJson<WardrobeItem>(apiPost(`/api/items/${itemId}/version`, { version }));

export function savePhoto(itemId: string, photo: File) {
  const form = new FormData();
  form.append('photo', photo);
  return readJson<WardrobeItem>(apiUpload(`/api/items/${itemId}`, form, 'PUT'));
}
