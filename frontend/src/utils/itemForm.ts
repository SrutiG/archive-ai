import type { WardrobeItem } from '../App';
import { apiUpload } from './api';

export type Measurements = NonNullable<WardrobeItem['measurements']>;

export interface ItemFormValues {
  title: string;
  category: string;
  subCategory: string;
  description: string;
  measurements: Measurements;
  colors: string[];
  fabrics: string[];
  silhouettes: string[];
  formalities: string[];
  styleTags: string[];
  seasons: string[];
  occasions: string[];
  pattern: string;
  fit: string;
  warmth: string;
  sheerness: string;
  brand: string;
  careNotes: string;
}

export const EMPTY_ITEM: ItemFormValues = {
  title: '',
  category: '',
  subCategory: '',
  description: '',
  measurements: {},
  colors: [],
  fabrics: [],
  silhouettes: [],
  formalities: [],
  styleTags: [],
  seasons: [],
  occasions: [],
  pattern: '',
  fit: '',
  warmth: '',
  sheerness: '',
  brand: '',
  careNotes: '',
};

export function toFormValues(item: WardrobeItem): ItemFormValues {
  const olderSilhouette = item.silhouette ? [item.silhouette] : [];
  return {
    title: item.title,
    category: item.category,
    subCategory: item.subCategory ?? '',
    description: item.description ?? '',
    measurements: item.measurements ?? {},
    colors: item.colors ?? [],
    fabrics: item.fabrics ?? [],
    silhouettes: item.silhouettes?.length ? item.silhouettes : olderSilhouette,
    formalities: item.formalities ?? [],
    styleTags: item.styleTags ?? [],
    seasons: item.seasons ?? [],
    occasions: item.occasions ?? [],
    pattern: item.pattern ?? '',
    fit: item.fit ?? '',
    warmth: item.warmth ?? '',
    sheerness: item.sheerness ?? '',
    brand: item.brand ?? '',
    careNotes: item.careNotes ?? '',
  };
}

const isBlank = (value: string | string[] | Measurements) =>
  typeof value === 'string' ? !value.trim() : Object.keys(value).length === 0;

function toFormData(values: Partial<ItemFormValues>, photo: File | null): FormData {
  const form = new FormData();
  for (const [field, value] of Object.entries(values)) {
    form.append(field, typeof value === 'string' ? value.trim() : JSON.stringify(value));
  }
  if (photo) {
    form.append('photo', photo);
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
export function addItem(values: ItemFormValues, photo: File | null) {
  const filledIn = Object.fromEntries(Object.entries(values).filter(([, value]) => !isBlank(value)));
  return send<{ aiWarning?: string }>(apiUpload('/api/items', toFormData(filledIn, photo)), 'Failed to add item');
}

/** Sends blanks too, because the server keeps the old value of anything that is not sent. */
export function updateItem(id: string, values: ItemFormValues, photo: File | null, removePhoto: boolean) {
  const form = toFormData(values, photo);
  form.append('removePhoto', String(removePhoto));
  return send<WardrobeItem>(apiUpload(`/api/items/${id}`, form, 'PUT'), 'Failed to update item');
}
