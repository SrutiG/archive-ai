export const stripLeadingMarkers = (value: string): string => value.replace(/^[\s]*[-•*·+]+[\s]*/, '');

export const normalizeWhitespace = (value: string): string => value.replace(/\s+/g, ' ').trim();

/** AI answers and old records refer to items by title, so titles are compared without bullets, case or extra spaces. */
export const normalizeTitleKey = (title: string): string =>
  normalizeWhitespace(stripLeadingMarkers(title || '')).toLowerCase();

const MAX_QUICK_ENTRY_TITLE_LENGTH = 60;

/** Turns "- red wool coat." into "Red Wool Coat". */
export function formatQuickEntryTitle(raw: string): string {
  const withoutTrailingPunctuation = stripLeadingMarkers(raw || '').replace(/[,.;:-]+$/, '');
  return shortenTitle(normalizeWhitespace(withoutTrailingPunctuation))
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function shortenTitle(title: string): string {
  if (title.length <= MAX_QUICK_ENTRY_TITLE_LENGTH) {
    return title;
  }
  return `${title.slice(0, MAX_QUICK_ENTRY_TITLE_LENGTH - 3).trimEnd()}...`;
}
