import { log } from '../shared/log';

interface PexelsSearch {
  photos?: Array<{ src: { medium?: string; large?: string } }>;
}

/** A photo that looks like the suggested item. Falls back to an Unsplash search link. */
export async function findSuggestionImage(idea: {
  title: string;
  category: string;
  brand?: string;
}): Promise<string> {
  const subject = idea.brand ? `${idea.brand} ${idea.title}` : `${idea.title} ${idea.category}`;
  const query = encodeURIComponent(`${subject} fashion`);
  return (await searchPexels(query)) ?? `https://source.unsplash.com/400x400/?${query}`;
}

async function searchPexels(query: string): Promise<string | undefined> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) {
    return undefined;
  }
  try {
    const response = await fetch(
      `https://api.pexels.com/v1/search?query=${query}&per_page=1&orientation=square`,
      { headers: { Authorization: apiKey } }
    );
    if (!response.ok) {
      log.warn('A Pexels search failed', undefined, { status: response.status });
      return undefined;
    }
    const { photos } = (await response.json()) as PexelsSearch;
    return photos?.[0]?.src.medium || photos?.[0]?.src.large;
  } catch (error) {
    log.warn('A Pexels search failed', error);
    return undefined;
  }
}
