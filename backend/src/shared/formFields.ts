/** Forms with a photo arrive as text, so a list can be an array, a JSON array or a comma-separated string. */
export function parseStringList(value: unknown): string[] {
  const entries = toEntries(value)
    .map(entry => String(entry ?? '').trim())
    .filter(Boolean);
  return [...new Set(entries)];
}

function toEntries(value: unknown): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }
  if (typeof value !== 'string') {
    return [];
  }
  const parsed = parseJson(value);
  return Array.isArray(parsed) ? parsed : value.split(',');
}

export function parseText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Returns undefined unless it is the address of a web page, because the browser opens it when it is tapped. */
export function parseWebUrl(value: unknown): string | undefined {
  const text = parseText(value);
  return /^https?:\/\//i.test(text) && URL.canParse(text) ? new URL(text).href : undefined;
}

/** Returns undefined for text that is not valid JSON. */
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
