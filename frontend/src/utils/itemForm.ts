import type { WardrobeItem } from '../App';

export type Measurements = NonNullable<WardrobeItem['measurements']>;

export interface ItemFormValues {
  title: string;
  category: string;
  subCategory: string;
  description: string;
  productUrl: string;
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
  layering: string;
  comfort: string;
  discomforts: string[];
  wearableWhen: string;
  brand: string;
  careNotes: string;
}

export const EMPTY_ITEM: ItemFormValues = {
  title: '',
  category: '',
  subCategory: '',
  description: '',
  productUrl: '',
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
  layering: '',
  comfort: '',
  discomforts: [],
  wearableWhen: '',
  brand: '',
  careNotes: '',
};

export function toFormValues(item: Omit<WardrobeItem, 'id' | 'createdAt' | 'imageUrl'>): ItemFormValues {
  const olderSilhouette = item.silhouette ? [item.silhouette] : [];
  return {
    title: item.title,
    category: item.category,
    subCategory: item.subCategory ?? '',
    description: item.description ?? '',
    productUrl: item.productUrl ?? '',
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
    layering: item.layering ?? '',
    comfort: item.comfort ?? '',
    discomforts: item.discomforts ?? [],
    wearableWhen: item.wearableWhen ?? '',
    brand: item.brand ?? '',
    careNotes: item.careNotes ?? '',
  };
}

export const isBlank = (value: ItemFormValues[keyof ItemFormValues]) =>
  typeof value === 'string' ? !value.trim() : Object.keys(value).length === 0;

/** A list repeats the name as the description when the user said nothing more. */
export const isOnlyTitle = ({ title, description }: ItemFormValues) =>
  description.replace(/\.$/, '').toLowerCase() === title.toLowerCase();

/** Adds what a shop's page says about an item. What the form already has stays. */
export function fillBlanks(values: ItemFormValues, listed: ItemFormValues): ItemFormValues {
  const known = Object.fromEntries(Object.entries(values).filter(([, value]) => !isBlank(value)));
  const filled: ItemFormValues = { ...listed, ...known };
  if (isOnlyTitle(values) && listed.description) {
    filled.description = listed.description;
  }
  if (filled.category !== listed.category) {
    // Kinds and measurements belong to a category
    filled.subCategory = values.subCategory;
    filled.measurements = values.measurements;
  }
  return filled;
}
