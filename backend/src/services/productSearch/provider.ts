import type { ProductListing } from '../../domain';
import type { ShopSection } from '../../domain/shopSection';

/** A service that finds products. Throws when it cannot search, so an empty list always means no matches. */
export interface ProductSearchProvider {
  readonly name: string;
  /** Without a section, it leans to neither women's nor men's clothes. */
  search(query: string, shopSection?: ShopSection): Promise<ProductListing[]>;
}

export const MAX_SEARCH_RESULTS = 10;

const REQUEST_TIMEOUT_MS = 15_000;

/** Reads a JSON answer from a shopping API, which can report an error with or without an error status. */
export async function fetchSearchAnswer<Answer extends { error?: string }>(
  provider: string,
  url: URL,
  headers?: Record<string, string>
): Promise<Answer> {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new Error(`${provider} answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
  }
  const answer = (await response.json()) as Answer;
  if (answer.error) {
    throw new Error(`${provider} reported an error: ${answer.error}`);
  }
  return answer;
}
