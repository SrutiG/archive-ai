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
    brand: item.brand ?? '',
    careNotes: item.careNotes ?? '',
  };
}
