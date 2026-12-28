import type { WardrobeItem } from '../domain';
import { parseJson, parseStringList, parseText } from '../shared/formFields';

const LIST_FIELDS = [
  'colors',
  'fabrics',
  'likelyFabrics',
  'formalities',
  'styleTags',
  'seasons',
  'occasions',
  'silhouettes',
  'discomforts',
] as const;
const TEXT_FIELDS = [
  'pattern', 'silhouette', 'fit', 'warmth', 'sheerness', 'layering', 'comfort', 'wearableWhen', 'brand', 'careNotes',
] as const;

export type ItemAttributes = Pick<WardrobeItem, (typeof LIST_FIELDS)[number] | (typeof TEXT_FIELDS)[number]>;

/**
 * Reads the attributes out of an item form. A field that was sent empty is in the result with an
 * empty value, and a field that was not sent is missing from it, so that edits can tell them apart.
 */
export function readItemAttributes(form: Record<string, unknown>): ItemAttributes {
  const attributes: Record<string, string | string[] | undefined> = {};
  for (const field of LIST_FIELDS) {
    if (field in form) {
      attributes[field] = parseStringList(form[field]);
    }
  }
  for (const field of TEXT_FIELDS) {
    if (field in form) {
      attributes[field] = parseText(form[field]) || undefined;
    }
  }

  if ('silhouettes' in form) {
    const silhouettes = parseStringList(form.silhouettes).map(value => value.toLowerCase());
    attributes.silhouettes = [...new Set(silhouettes)];
    // `silhouette` is the older, single-value field. Keep it in step for code that still reads it.
    if (!('silhouette' in form) && silhouettes.length > 0) {
      attributes.silhouette = silhouettes[0];
    }
  }
  return attributes as ItemAttributes;
}

/** Drops empty values, so that spreading the result never overwrites a real value with a blank. */
export function withoutBlanks<T extends object>(values: T): Partial<T> {
  const isBlank = (value: unknown) =>
    value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
  return Object.fromEntries(Object.entries(values).filter(([, value]) => !isBlank(value))) as Partial<T>;
}

/** Returns undefined when there are no measurements, or none that can be read. */
export function readMeasurements(value: unknown): WardrobeItem['measurements'] {
  const measurements = typeof value === 'string' ? parseJson(value) : value;
  return (measurements || undefined) as WardrobeItem['measurements'];
}

/** AI answers and shops give plain strings. This is the one place where they are taken as our option types. */
export function asItemAttributes(values: Record<string, string | string[] | undefined>): Partial<ItemAttributes> {
  return withoutBlanks(values) as Partial<ItemAttributes>;
}
