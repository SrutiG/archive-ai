import { spendPaidCall } from '../../aiClient';
import type { ProductListing } from '../../domain';
import { fetchSearchAnswer, MAX_SEARCH_RESULTS, type ProductSearchProvider } from './provider';

/** Ask for more than we show, because some are filtered out. */
const RESULTS_TO_REQUEST = 20;

const WEARABLE_TERMS = [
  'clothing', 'apparel', 'fashion', 'wear', 'footwear', 'activewear', 'knitwear', 'top', 'shirt', 'blouse', 'sweater', 'jacket', 'coat',
  'dress', 'skirt', 'pants', 'trousers', 'jeans', 'shoes', 'boots', 'heels', 'sneakers', 'sandals',
  'bag', 'handbag', 'backpack', 'tote', 'purse', 'belt', 'scarf', 'hat', 'accessories', 'jewelry', 'underwear', 'lingerie', 'swimwear',
];
const OTHER_PRODUCT_TERMS = [
  'electronics', 'phone', 'laptop', 'tablet', 'computer', 'furniture', 'home', 'kitchen',
  'appliance', 'book', 'game', 'toy', 'tool', 'hardware', 'food', 'beverage', 'supplement',
  'vitamin', 'car', 'vehicle', 'automotive',
];
const MENSWEAR_TERMS = ['men', 'male', 'guy', 'boy'];

/** The fields we read. SerpAPI names them differently from one kind of result to the next. */
interface ShoppingResult {
  title?: string;
  product_title?: string;
  source?: string;
  brand?: string;
  seller?: string;
  description?: string;
  product_description?: string;
  thumbnail?: string;
  image?: string;
  product_image?: string;
  original_image?: string;
  images?: Array<{ original?: string; thumbnail?: string }>;
  link?: string;
  product_link?: string;
  price?: string;
  product_price?: string;
}

/** Google Shopping, through SerpAPI. Every search is billed. */
export class GoogleShoppingProvider implements ProductSearchProvider {
  readonly name = 'Google Shopping';

  constructor(private readonly apiKey: string) {}

  async search(query: string): Promise<ProductListing[]> {
    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('api_key', this.apiKey);
    url.searchParams.set('q', asWomenswearQuery(query));
    url.searchParams.set('engine', 'google_shopping');
    url.searchParams.set('num', String(RESULTS_TO_REQUEST));
    url.searchParams.set('tbs', 'vw:g');

    await spendPaidCall();
    const answer = await fetchSearchAnswer<{ error?: string; shopping_results?: ShoppingResult[] }>('SerpAPI', url);
    return (answer.shopping_results ?? []).filter(isWomenswear).slice(0, MAX_SEARCH_RESULTS).map(toListing);
  }
}

function asWomenswearQuery(query: string): string {
  const lowerQuery = query.toLowerCase();
  const audience = lowerQuery.includes('women') ? '' : 'womens ';
  const isAboutClothing = ['clothing', 'fashion', 'apparel', 'wear'].some(term => lowerQuery.includes(term));
  return `${audience}${query}${isAboutClothing ? '' : ' clothing'}`;
}

function isWomenswear(result: ShoppingResult): boolean {
  const text = `${titleOf(result)} ${descriptionOf(result)}`.toLowerCase();
  // Whole words only: "laptop" is not a top, and "garment" is not for men
  const names = (terms: string[]) => new RegExp(`\\b(?:${terms.join('|')})(?:'?s|es)?\\b`).test(text);
  if (names(MENSWEAR_TERMS) && !text.includes('women')) {
    return false;
  }
  // Better to show a product we cannot place than to hide it
  return names(WEARABLE_TERMS) || !names(OTHER_PRODUCT_TERMS);
}

function toListing(result: ShoppingResult): ProductListing {
  return {
    title: titleOf(result),
    brand: result.source || result.brand || result.seller || undefined,
    description: descriptionOf(result),
    imageUrl: imageOf(result),
    productUrl: result.link || result.product_link || '',
    price: result.price || result.product_price || undefined,
    rawMetadata: { ...result },
  };
}

const titleOf = (result: ShoppingResult): string => result.title || result.product_title || '';

const descriptionOf = (result: ShoppingResult): string => result.description || result.product_description || '';

function imageOf(result: ShoppingResult): string {
  const [firstImage] = result.images ?? [];
  return (
    result.thumbnail ||
    result.image ||
    result.product_image ||
    result.original_image ||
    firstImage?.original ||
    firstImage?.thumbnail ||
    ''
  );
}
