import { isAIConfigured } from '../../aiClient';
import type { ProductListing } from '../../domain';
import { findCategoryInText } from '../../domain/categoryKeywords';
import { loadPage } from '../../security/pageLimits';
import { extractItemMetadata } from '../itemMetadata';
import { findProductDetails } from '../productSearch/webSearch';
import {
  brandFromAddress,
  listingFromAddress,
  menuCategoryOf,
  productNameFromAddress,
  searchTermsFromAddress,
} from './address';
import { findPageColors } from './colors';
import { findDescription } from './description';
import { fetchPage, fetchPageOnce } from './fetchPage';
import { isErrorPage } from './pageChecks';
import { findPhoto, isUsablePhoto } from './photo';
import { readProductData } from './productData';
import { isShop, ownBrandOf, shopSlugOf } from './shops';
import { findTitle, shortenTitle } from './title';
import { log } from '../../shared/log';

const MIN_SEARCH_LENGTH = 4;
const QUICK_READ_MS = 5_000;

/**
 * Reads a product from its page in a shop. Returns null when neither the page nor its address says
 * enough, or throws `non_product_page` if the shop showed an error in place of a product.
 */
export async function scrapeProductFromUrl(productUrl: string): Promise<ProductListing | null> {
  const [pageUrl] = productUrl.split('#');
  const html = await fetchPage(pageUrl);
  if (!html) {
    return findUnreadableProduct(productUrl);
  }
  if (isErrorPage(html)) {
    const product = await findUnreadableProduct(productUrl);
    if (product) return product;
    throw new Error('non_product_page');
  }

  const listing = readListing(html, productUrl);
  if (!listing.imageUrl) {
    Object.assign(listing, await findPhotoOnWeb(listing, productUrl));
  }
  return addDetails(listing);
}

/** What a shop's page says about its product, such as the exact materials. Many shops refuse us, so a miss is normal. */
export async function readPageDescription(productUrl: string): Promise<string | undefined> {
  try {
    const [pageUrl] = productUrl.split('#');
    const html = await fetchPageOnce(pageUrl, QUICK_READ_MS);
    return html && !isErrorPage(html) ? readListing(html, productUrl).description : undefined;
  } catch (error) {
    log.warn('Could not read the page of a listing', error);
    return undefined;
  }
}

function readListing(html: string, productUrl: string): ProductListing {
  const $ = loadPage(html);
  const url = new URL(productUrl);
  const published = readProductData($, html, productUrl);
  const title = findTitle($, published.name, url);
  const description = findDescription($, html, published);
  const productText = `${title} ${description}`;

  return {
    title: shortenTitle(title) || productUrl,
    brand:
      ownBrandOf(url.hostname) ||
      $('meta[name="brand"]').attr('content') ||
      $('meta[property="product:brand"]').attr('content') ||
      published.brand ||
      shopSlugOf(url.hostname),
    description,
    imageUrl: findPhoto($, published.image, productUrl),
    productUrl,
    category: findCategoryInText(url.pathname),
    colors: findPageColors($, productText, published.color),
    rawMetadata: { source: 'page' },
  };
}

async function addDetails(listing: ProductListing): Promise<ProductListing> {
  const details = await extractItemMetadata(listing.title, listing.description, listing.imageUrl);
  return {
    ...listing,
    category: details.category || listing.category,
    materials: details.fabrics,
    colors: details.colors || listing.colors,
  };
}

async function findPhotoOnWeb(
  { title, brand = '' }: ProductListing,
  productUrl: string
): Promise<Pick<ProductListing, 'imageUrl' | 'rawMetadata'>> {
  const isUntitled = title === productUrl || title.toLowerCase() === brand.toLowerCase();
  const itemName = isUntitled ? menuCategoryOf(new URL(productUrl)) ?? '' : title;
  const { imageUrl } = await searchWebForProduct(`${brand} ${itemName}`.trim(), productUrl);
  return imageUrl ? { imageUrl, rawMetadata: { source: 'page', webSearchFallback: true } } : {};
}

/** Falls back to a web search, and then to what the address says. */
async function findUnreadableProduct(productUrl: string): Promise<ProductListing | null> {
  const url = new URL(productUrl);
  const found = await searchWebForProduct(searchTermsFromAddress(url), productUrl);
  if (found.title || found.imageUrl) {
    const brand = brandFromAddress(url);
    return {
      title: shortenTitle(found.title || productNameFromAddress(url) || brand),
      brand,
      imageUrl: found.imageUrl,
      productUrl,
      rawMetadata: { source: 'web_search', webSearchFallback: true },
    };
  }
  const listing = listingFromAddress(url);
  if (!listing) {
    return null;
  }
  // Only SSENSE's addresses say enough about the item to be worth a paid AI call
  const isDescriptive = isShop(url.hostname, 'ssense.com');
  return isDescriptive ? addDetails({ ...listing, productUrl }) : { ...listing, productUrl };
}

/** Costs a web search. The product is still useful without what it finds, so a failure is only logged. */
async function searchWebForProduct(
  searchTerms: string,
  productUrl: string
): Promise<{ title?: string; imageUrl?: string }> {
  if (!isAIConfigured() || searchTerms.length < MIN_SEARCH_LENGTH) {
    return {};
  }
  try {
    return await findProductDetails(searchTerms, productUrl, isUsablePhoto);
  } catch (error) {
    log.warn('Could not look up a product on the web', error);
    return {};
  }
}
