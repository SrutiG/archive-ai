import { spendPaidCall } from '../../aiClient';
import type { ProductListing } from '../../domain';
import { nameSection, sectionsNamedIn, sectionToSearch, type ShopSection } from '../../domain/shopSection';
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

/** The fields we read. SerpAPI names them differently from one kind of answer to the next. */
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

  async search(query: string, shopSection?: ShopSection): Promise<ProductListing[]> {
    const section = sectionToSearch(query, shopSection);
    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('api_key', this.apiKey);
    url.searchParams.set('q', asClothingQuery(nameSection(query, section)));
    url.searchParams.set('engine', 'google_shopping');
    url.searchParams.set('num', String(RESULTS_TO_REQUEST));
    url.searchParams.set('tbs', 'vw:g');

    await spendPaidCall();
    const answer = await fetchSearchAnswer<{ error?: string; shopping_results?: ShoppingResult[] }>('SerpAPI', url);
    return (answer.shopping_results ?? [])
      .filter(product => isWearable(product) && isFromSection(product, section))
      .slice(0, MAX_SEARCH_RESULTS)
      .map(toListing);
  }
}

function asClothingQuery(query: string): string {
  const isAboutClothing = ['clothing', 'fashion', 'apparel', 'wear'].some(term => query.toLowerCase().includes(term));
  return isAboutClothing ? query : `${query} clothing`;
}

const textOf = (product: ShoppingResult): string => `${titleOf(product)} ${descriptionOf(product)}`;

/** Most products do not name a section, and those are kept. */
function isFromSection(product: ShoppingResult, section: ReturnType<typeof sectionToSearch>): boolean {
  const named = sectionsNamedIn(textOf(product));
  return !section || named.length === 0 || named.includes(section);
}

function isWearable(product: ShoppingResult): boolean {
  // Whole words only: "laptop" is not a top
  const names = (terms: string[]) => new RegExp(`\\b(?:${terms.join('|')})(?:'?s|es)?\\b`, 'i').test(textOf(product));
  // Better to show a product we cannot place than to hide it
  return names(WEARABLE_TERMS) || !names(OTHER_PRODUCT_TERMS);
}

function toListing(product: ShoppingResult): ProductListing {
  return {
    title: titleOf(product),
    brand: product.source || product.brand || product.seller || undefined,
    description: descriptionOf(product),
    imageUrl: imageOf(product),
    productUrl: product.link || product.product_link || '',
    price: product.price || product.product_price || undefined,
    rawMetadata: { ...product },
  };
}

const titleOf = (product: ShoppingResult): string => product.title || product.product_title || '';

const descriptionOf = (product: ShoppingResult): string => product.description || product.product_description || '';

function imageOf(product: ShoppingResult): string {
  const [firstImage] = product.images ?? [];
  return (
    product.thumbnail ||
    product.image ||
    product.product_image ||
    product.original_image ||
    firstImage?.original ||
    firstImage?.thumbnail ||
    ''
  );
}
