import type { ProductListing } from '../../domain';
import { findColors } from '../../domain/attributeKeywords';
import { findCategoryInTitle } from '../../domain/categoryKeywords';
import { isGapShop, isShop, shopNameOf } from './shops';

const isNumber = (part: string) => /^\d+$/.test(part);
const isHtmlFile = (part: string) => /\.html?$/i.test(part);

/** Parts of a shop's address that say where the product is, and not what it is. */
const GENERIC_PARTS = [
  'en', 'us', 'html', 'shop', 'product', 'products', 'clothing', 'bottoms', 'pants', 'sweaters',
  'gifts-for-running-lifestyle',
];

/** Turns ".../products/pleated-midi-skirt/12345" into "Pleated Midi Skirt". */
export function titleFromAddress(url: URL): string | undefined {
  const name = partsOf(url).findLast(
    part =>
      part.length > 3 &&
      !isNumber(part) &&
      !isHtmlFile(part) &&
      !/^\d{4}_\d{4}_\d{3}$/.test(part) &&
      !GENERIC_PARTS.includes(part.toLowerCase())
  );
  return name && asTitle(name);
}

/** The words to search the web for when a page could not be opened. */
export function searchTermsFromAddress(url: URL): string {
  return `${brandFromAddress(url)} ${menuCategoryOf(url) || asTitle(productPartOf(url))}`.trim();
}

/** Addresses of Gap's shops have no product name, but can end in a category: nav=meganav:WOMEN:Pants */
export function menuCategoryOf(url: URL): string | undefined {
  const [, ...menuPath] = isGapShop(url.hostname) ? (url.searchParams.get('nav') ?? '').split(':') : [];
  return menuPath.at(-1);
}

export function brandFromAddress(url: URL): string {
  if (isShop(url.hostname, 'ssense.com')) {
    // /en-us/women/product/by-far/black-bag/123
    const parts = partsOf(url);
    const brand = parts[parts.indexOf('product') + 1];
    return parts.includes('product') && brand ? asTitle(brand) : 'SSENSE';
  }
  return shopNameOf(url.hostname);
}

/** The product's own part of the address, for a title when nothing better is known. */
export function productNameFromAddress(url: URL): string {
  return asTitle(productPartOf(url));
}

/** Shops that often refuse to be read, but name the product in the address. */
const SHOPS_WITH_CLEAR_ADDRESSES = ['hoka.com', 'loft.com', 'urbanoutfitters.com', 'ssense.com'];

/** Shopify, which runs many small shops, puts the name after "products", as in /products/pleated-midi-skirt. */
const isNamedInAddress = (url: URL): boolean => /\/products\/[a-z]+-[a-z]/i.test(url.pathname);

/** Describes a product from its address alone. Returns null when the address says too little. */
export function listingFromAddress(url: URL): ProductListing | null {
  const title = titleFromAddress(url);
  const isClear = isNamedInAddress(url) || SHOPS_WITH_CLEAR_ADDRESSES.some(domain => isShop(url.hostname, domain));
  if (!title || !isClear) {
    return null;
  }
  const colors = findColors(title);
  return {
    title,
    brand: brandFromAddress(url),
    productUrl: url.toString(),
    category: findCategoryInTitle(title),
    colors: colors.length > 0 ? colors : undefined,
    rawMetadata: { source: 'address' },
  };
}

/** The last part, or the one before it when the last is only a product number or a file. */
function productPartOf(url: URL): string {
  const parts = partsOf(url);
  const last = parts.at(-1) ?? '';
  const isOnlyNumber = isShop(url.hostname, 'ssense.com') ? isNumber(last) : isHtmlFile(last);
  return isOnlyNumber && parts.length > 1 ? parts[parts.length - 2] : last;
}

const partsOf = (url: URL): string[] => url.pathname.split('/').filter(Boolean);

const asTitle = (part: string): string =>
  part
    .replace(/[-_]+/g, ' ')
    .replace(/\b[a-z]/g, letter => letter.toUpperCase())
    .trim();
