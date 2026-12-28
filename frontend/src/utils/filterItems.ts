import type { WardrobeItem } from '../App';

/** An empty string means that anything goes. */
export interface ItemFilter {
  search: string;
  category: string;
  subCategory: string;
  brand: string;
  color: string;
}

export const NO_FILTER: ItemFilter = { search: '', category: '', subCategory: '', brand: '', color: '' };

export interface CountedValue {
  value: string;
  count: number;
}

const OTHER = 'Other';

const CATEGORY_ORDER = [
  'Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Swimwear', 'Underwear & Sleepwear', 'Shoes', 'Bags',
  'Jewelry', 'Accessories',
];

export const searchableText = (item: WardrobeItem): string =>
  [item.title, item.brand, item.category, item.subCategory, item.description, item.pattern]
    .concat(item.colors, item.fabrics, item.seasons, item.occasions, item.styleTags)
    .join(' ');

/** True if the text contains every word of the search, in any order. */
export const matchesSearch = (text: string, search: string): boolean => {
  const lowerCaseText = text.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every(word => lowerCaseText.includes(word));
};

const subCategoryOf = (item: WardrobeItem) => item.subCategory || OTHER;

export function filterItems(items: WardrobeItem[], filter: ItemFilter): WardrobeItem[] {
  const { search, category, subCategory, brand, color } = filter;
  return items.filter(
    item =>
      (!category || item.category === category) &&
      (!subCategory || subCategoryOf(item) === subCategory) &&
      (!brand || item.brand === brand) &&
      (!color || item.colors?.some(itemColor => itemColor === color)) &&
      matchesSearch(searchableText(item), search)
  );
}

/** The values found in these items or outfits, the most common first and "Other" last. */
export function countValues<T>(items: T[], valuesOf: (item: T) => string[]): CountedValue[] {
  const counts = new Map<string, number>();
  items.flatMap(valuesOf).forEach(value => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => Number(a.value === OTHER) - Number(b.value === OTHER) || b.count - a.count);
}

export const countSubCategories = (items: WardrobeItem[]) => countValues(items, item => [subCategoryOf(item)]);
export const countBrands = (items: WardrobeItem[]) => countValues(items, ({ brand }) => (brand ? [brand] : []));
export const countColors = (items: WardrobeItem[]) => countValues(items, ({ colors }) => colors ?? []);

/** The categories of these items, from what is worn first to what is added last. */
export function listCategories(items: WardrobeItem[]): string[] {
  const place = (category: string) => {
    const index = CATEGORY_ORDER.indexOf(category);
    return index === -1 ? CATEGORY_ORDER.length : index;
  };
  return [...new Set(items.map(({ category }) => category))].sort((a, b) => place(a) - place(b));
}

export const countCategories = (items: WardrobeItem[]): CountedValue[] =>
  listCategories(items).map(value => ({ value, count: items.filter(({ category }) => category === value).length }));
