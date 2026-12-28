import type { ProductListing } from '../../domain';
import { nameSection, sectionToSearch, type ShopSection } from '../../domain/shopSection';
import { fetchSearchAnswer, MAX_SEARCH_RESULTS, type ProductSearchProvider } from './provider';

interface EtsyListing {
  listing_id: number;
  title?: string;
  description?: string;
  url?: string;
  price?: unknown;
  taxonomy_path?: string[];
  Shop?: { shop_name?: string };
  Images?: Array<{ url_fullxfull?: string; url_570xN?: string; url_75x75?: string }>;
}

/** Etsy, for handmade and vintage items. Its API is free. */
export class EtsyProvider implements ProductSearchProvider {
  readonly name = 'Etsy';

  constructor(private readonly apiKey: string) {}

  async search(query: string, shopSection?: ShopSection): Promise<ProductListing[]> {
    const url = new URL('https://openapi.etsy.com/v3/application/listings/active');
    url.searchParams.set('keywords', nameSection(query, sectionToSearch(query, shopSection)));
    url.searchParams.set('limit', String(MAX_SEARCH_RESULTS));
    url.searchParams.set('includes', 'Images,Shop');

    const answer = await fetchSearchAnswer<{ error?: string; results?: EtsyListing[] }>('Etsy', url, {
      'x-api-key': this.apiKey,
    });
    return (answer.results ?? []).map(toListing);
  }
}

function toListing(listing: EtsyListing): ProductListing {
  const [photo] = listing.Images ?? [];
  return {
    title: listing.title || '',
    brand: listing.Shop?.shop_name || undefined,
    description: listing.description || '',
    imageUrl: photo?.url_fullxfull || photo?.url_570xN || photo?.url_75x75 || '',
    productUrl: listing.url || `https://www.etsy.com/listing/${listing.listing_id}`,
    price: listing.price ? `$${listing.price}` : undefined,
    category: listing.taxonomy_path?.[0] || undefined,
    rawMetadata: { ...listing },
  };
}
