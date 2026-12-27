export const stripLeadingMarkers = (value: string): string => value.replace(/^[\s]*[-•*·+]+[\s]*/, '');

export const normalizeWhitespace = (value: string): string => value.replace(/\s+/g, ' ').trim();

/** AI answers and old records refer to items by title, so titles are compared without bullets, case or extra spaces. */
export const normalizeTitleKey = (title: string): string =>
  normalizeWhitespace(stripLeadingMarkers(title || '')).toLowerCase();
