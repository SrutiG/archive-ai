/** AI answers can put a list marker in front of a title. */
export const formatTitleForDisplay = (title: string): string =>
  title.replace(/^\s*[-•*·+]+\s*/, '').replace(/\s+/g, ' ').trim();

export const normalizeTitleForMatch = (title: string): string => formatTitleForDisplay(title).toLowerCase();
