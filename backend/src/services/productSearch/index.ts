import { AIServiceError, isAIConfigured } from '../../aiClient';
import type { ProductListing } from '../../domain';
import type { ShopSection } from '../../domain/shopSection';
import { EtsyProvider } from './etsy';
import { GoogleShoppingProvider } from './googleShopping';
import type { ProductSearchProvider } from './provider';
import { OpenAIWebSearchProvider } from './webSearch';
import { log } from '../../shared/log';

/** The services that have a key, in the order they are tried. */
function configuredProviders(): ProductSearchProvider[] {
  const { SERPAPI_KEY, ETSY_API_KEY } = process.env;
  const providers: ProductSearchProvider[] = [];
  if (SERPAPI_KEY) providers.push(new GoogleShoppingProvider(SERPAPI_KEY));
  if (isAIConfigured()) providers.push(new OpenAIWebSearchProvider());
  if (ETSY_API_KEY) providers.push(new EtsyProvider(ETSY_API_KEY));
  return providers;
}

/**
 * Searches with the first service that answers. Throws AIServiceError when none is set up or all of
 * them fail, so an empty list always means no matches.
 */
export async function searchProducts(query: string, shopSection?: ShopSection): Promise<ProductListing[]> {
  const providers = configuredProviders();
  if (providers.length === 0) {
    throw new AIServiceError(
      'not_configured',
      'Product search is not set up on the server. Set OPENAI_API_KEY, SERPAPI_KEY or ETSY_API_KEY.'
    );
  }

  let lastError: unknown;
  for (const provider of providers) {
    try {
      return await provider.search(query, shopSection);
    } catch (error) {
      lastError = error;
      log.warn('A product search failed', error, { provider: provider.name });
    }
  }
  throw lastError instanceof AIServiceError
    ? lastError
    : new AIServiceError('unavailable', 'Product search is unavailable right now. Please try again.', lastError);
}
