import type { WardrobeItem } from '../App';
import { apiPut, apiUpload } from './api';
import type { FoundItem } from './findItems';
import { isBlank, type ItemFormValues } from './itemForm';

/** The user's own photo, or the address of a shop's. */
interface NewPhoto {
  file: File | null;
  shopPhotoUrl: string | null;
}

function toFormData(values: Partial<ItemFormValues>, { file, shopPhotoUrl }: NewPhoto): FormData {
  const form = new FormData();
  for (const [field, value] of Object.entries(values)) {
    form.append(field, typeof value === 'string' ? value.trim() : JSON.stringify(value));
  }
  if (file) {
    form.append('photo', file);
  }
  if (shopPhotoUrl) {
    form.append('imageUrl', shopPhotoUrl);
  }
  return form;
}

async function send<T>(request: Promise<Response>, failure: string): Promise<T> {
  const response = await request;
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || failure);
  }
  return body;
}

/** Leaves out what is blank, because the server fills in missing details from the description. */
export function addItem(values: ItemFormValues, photo: NewPhoto) {
  const filledIn = Object.fromEntries(Object.entries(values).filter(([, value]) => !isBlank(value)));
  return send<WardrobeItem & { aiWarning?: string }>(apiUpload('/api/items', toFormData(filledIn, photo)), 'Failed to add item');
}

/** Sends blanks too. The server has looked at this item before, and would pay to look for them again. */
export function addFoundItem({ values, photo, imageUrl }: FoundItem) {
  const form = toFormData(values, { file: photo ?? null, shopPhotoUrl: imageUrl ?? null });
  return send<WardrobeItem>(apiUpload('/api/items', form), 'Please try again.');
}

/** Saves a few details, and leaves the rest of the item as it is. */
export function changeItem(id: string, change: Partial<WardrobeItem>) {
  return send<WardrobeItem>(apiPut(`/api/items/${id}`, change), 'Failed to update item');
}

interface PhotoChange extends NewPhoto {
  isSavedPhotoRemoved: boolean;
}

/** Sends blanks too, because the server keeps the old value of anything that is not sent. */
export function updateItem(id: string, values: ItemFormValues, photo: PhotoChange) {
  const form = toFormData(values, photo);
  form.append('removePhoto', String(photo.isSavedPhotoRemoved));
  return send<WardrobeItem>(apiUpload(`/api/items/${id}`, form, 'PUT'), 'Failed to update item');
}
