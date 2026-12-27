import type { LoadedPage } from '../../security/pageLimits';
import { titleFromAddress } from './address';
import { shopSlugOf } from './shops';

const MIN_TITLE_LENGTH = 6;
const MAX_TITLE_LENGTH = 150;
/** The patterns that shorten a title are slow on very long text. */
const MAX_TEXT_TO_SHORTEN = 2_000;

const NAME_SELECTORS = [
  '[data-product-name]',
  '.product-name',
  '.product-title',
  '[class*="product"][class*="name"]',
  '[class*="title"]',
  'main h1',
  '[role="main"] h1',
];

/** Finds the product's name. `publishedName` is the one from the page's product data. */
export function findTitle($: LoadedPage, publishedName: string | undefined, pageUrl: URL): string {
  const title =
    [
      publishedName,
      $('meta[property="og:title"]').attr('content'),
      $('h1').first().text().trim(),
      $('title').first().text().trim(),
    ].find(isLongEnough) ?? '';
  if (!namesOnlyTheShop(title, pageUrl.hostname)) {
    return title;
  }
  return titleFromAddress(pageUrl) ?? findNameInPage($) ?? title;
}

function namesOnlyTheShop(title: string, host: string): boolean {
  const lowerTitle = title.toLowerCase();
  return !title || lowerTitle.includes(shopSlugOf(host)) || ['features', 'description'].includes(lowerTitle);
}

function findNameInPage($: LoadedPage): string | undefined {
  return NAME_SELECTORS.map(selector => $(selector).first().text().trim().split('\n')[0].trim()).find(isProductName);
}

function isProductName(text: string): boolean {
  const isPromotionOrLabel = /reward|\$10|^\$|features|description/i.test(text);
  const isProductNumber = /^[\d_]+$/.test(text);
  return isLongEnough(text) && !isPromotionOrLabel && !isProductNumber;
}

const isLongEnough = (text: string | undefined): text is string => (text ?? '').length >= MIN_TITLE_LENGTH;

/** Drops the shop's name from the end of a long title first, and cuts between words if that is not enough. */
export function shortenTitle(title: string): string {
  if (title.length <= MAX_TITLE_LENGTH) {
    return title;
  }
  let shortened = title.slice(0, MAX_TEXT_TO_SHORTEN);
  for (const ending of [/ - [^-]+$/, / \| [^|]+$/, / \/ [^/]+$/, /\s*-\s*[A-Z][a-z]+\s*$/]) {
    shortened = shortened.replace(ending, '');
    if (shortened.length <= MAX_TITLE_LENGTH) {
      return shortened.trim();
    }
  }
  const [firstPart = shortened] = shortened.split(/[|—–-]/).map(part => part.trim()).filter(Boolean);
  return firstPart.length <= MAX_TITLE_LENGTH ? firstPart : cutBetweenWords(firstPart);
}

function cutBetweenWords(text: string): string {
  const cut = text.slice(0, MAX_TITLE_LENGTH - 3);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > MAX_TITLE_LENGTH * 0.7 ? cut.slice(0, lastSpace) : cut}...`;
}
