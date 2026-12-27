import { findAssignedObject, type LoadedPage } from '../../security/pageLimits';
import { completeUrl } from './photo';
import { isShop } from './shops';

/** What a shop's page says about its product in a form meant for programs. */
export interface ProductData {
  name?: string;
  image?: string;
  brand?: string;
  color?: string;
  description?: string;
  material?: string;
}

type Json = Record<string, unknown>;

const INLINE_PRODUCT_START = '{"@context":"https://schema.org","@type":"Product"';

/** Reads every kind of product data on the page. Where they disagree, the first kind wins. */
export function readProductData($: LoadedPage, html: string, pageUrl: string): ProductData {
  const sources = [...readLinkedData($), readShopifyData($, html, pageUrl), readPageState(html), readInlineProduct(html)];
  const productData: ProductData = {};
  for (const source of sources) {
    productData.name ||= source.name;
    productData.image ||= source.image;
    productData.brand ||= source.brand;
    productData.color ||= source.color;
    productData.description ||= source.description;
    productData.material ||= source.material;
  }
  if (productData.image) {
    productData.image = completeUrl(productData.image, pageUrl);
  }
  return productData;
}

/** The product data that shops publish for search engines. */
function readLinkedData($: LoadedPage): ProductData[] {
  return $('script[type="application/ld+json"]')
    .map((_, script) => $(script).contents().text())
    .get()
    .flatMap(text => parseJson(text))
    .filter(isJson)
    .filter(entry => [entry['@type']].flat().includes('Product'))
    .map(asProductData);
}

function readShopifyData($: LoadedPage, html: string, pageUrl: string): ProductData {
  if (!html.includes('Shopify.theme') && !isShop(new URL(pageUrl).hostname, 'myshopify.com')) {
    return {};
  }
  const photos = $('script')
    .map((_, script) => $(script).html() ?? '')
    .get()
    .filter(script => script.includes('"product"'))
    .map(script => script.match(/"featured_image"\s*:\s*"([^"]+)"/i)?.[1]);
  return { image: photos.find(Boolean) };
}

/** The data that some shops' scripts build the page from. Its shape differs, so take any photo in it. */
function readPageState(html: string): ProductData {
  const stateText =
    findAssignedObject(html, /window\.__PRELOADED_STATE__\s*=\s*(?=\{)/i) ||
    findAssignedObject(html, /window\.__STATE__\s*=\s*(?=\{)/i) ||
    findAssignedObject(html, /window\.__NEXT_DATA__\s*=\s*(?=\{)/i);
  const state = stateText ? parseJson(stateText) : undefined;
  if (!isJson(state)) {
    return {};
  }
  const photos = findPhotoUrls(state);
  return { name: asText(state.name), image: photos.find(url => /product|pdp/i.test(url)) ?? photos[0] };
}

function findPhotoUrls(value: unknown): string[] {
  if (typeof value === 'string') {
    return /\.(png|jpe?g|webp)(\?|$)/i.test(value) ? [value] : [];
  }
  return isJson(value) || Array.isArray(value) ? Object.values(value).flatMap(findPhotoUrls) : [];
}

/** Gap's shops put product data inside a longer script, without marking it. */
function readInlineProduct(html: string): ProductData {
  const start = html.indexOf(INLINE_PRODUCT_START);
  const product = start === -1 ? undefined : parseJson(cutOutObject(html, start));
  return isJson(product) ? asProductData(product) : {};
}

/** Returns the JSON object that begins at `start`, up to its own closing brace. */
function cutOutObject(text: string, start: number): string {
  let depth = 0;
  let isInString = false;
  for (let index = start; index < text.length; index++) {
    const character = text[index];
    if (character === '\\') {
      index++;
    } else if (character === '"') {
      isInString = !isInString;
    } else if (!isInString && character === '{') {
      depth++;
    } else if (!isInString && character === '}' && --depth === 0) {
      return text.slice(start, index + 1);
    }
  }
  return '';
}

function asProductData(product: Json): ProductData {
  const { name, image, brand, color, description, material } = product;
  return {
    name: asText(name),
    image: firstPhoto(image),
    brand: asText(isJson(brand) ? brand.name : brand),
    color: asText(color),
    description: asText(description),
    material: asText(material),
  };
}

function firstPhoto(image: unknown): string | undefined {
  if (Array.isArray(image)) {
    return asText(image[0]);
  }
  if (!isJson(image)) {
    return asText(image);
  }
  // The last two are how Gap's shops name them
  return asText(image.url || image['@id'] || image.src || image.PRIMARY || image.VIEW_LARGE_IMAGE);
}

const asText = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

const isJson = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Shops publish broken JSON now and then. The rest of the page is still worth reading. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
