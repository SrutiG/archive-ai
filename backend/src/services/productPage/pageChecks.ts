import { loadPage, type LoadedPage } from '../../security/pageLimits';

const MIN_PAGE_LENGTH = 500;
const MIN_TEXT_LENGTH = 500;
const LARGE_PAGE_LENGTH = 100_000;
const MANY_SCRIPTS = 10;

const ERROR_PHRASES = [
  '404',
  'not found',
  'oh no, something went wrong',
  'site is under maintenance',
  'access denied',
  'verify you are a human',
  'blocked',
  'access to this page has been denied',
];

/** What shops show in place of a page while something is wrong. "." stands for either kind of apostrophe. */
const NOTICE = /we.re working on it|be right back|something went wrong|under maintenance/i;

/** Whether the page looks like an empty shell that scripts fill in, so that it says nothing about the product. */
export function isEmptyShell(html: string, host: string): boolean {
  if (html.length < MIN_PAGE_LENGTH) {
    return true;
  }
  const $ = loadPage(html);
  if (hasLinkPreview($, host)) {
    return false;
  }
  const headings = $('h1').map((_, heading) => $(heading).text().trim()).get().filter(Boolean);
  return headings.length === 0 ? isShellWithoutHeading($, html.length, host) : isShellWithHeading($, headings, host);
}

/** Shops whose pages are built by scripts often still name and show the product for link previews. */
function hasLinkPreview($: LoadedPage, host: string): boolean {
  const title = $('meta[property="og:title"]').attr('content') ?? '';
  const photo = $('meta[property="og:image"]').attr('content');
  return Boolean(title && photo) && !isOnlyShopName(title, host);
}

function isShellWithoutHeading($: LoadedPage, htmlLength: number, host: string): boolean {
  const title = textOf($, 'title') || $('meta[property="og:title"]').attr('content') || '';
  if (isOnlyShopName(title, host)) {
    return true;
  }
  const textLength = $('body').text().trim().length;
  const isMostlyCode = htmlLength > LARGE_PAGE_LENGTH && textLength / htmlLength < 0.1;
  return isMostlyCode || textLength <= MIN_TEXT_LENGTH;
}

function isShellWithHeading($: LoadedPage, headings: string[], host: string): boolean {
  const hostStart = host.split('.')[0];
  const title = textOf($, 'title');
  const hasGenericTitle =
    title.length < 10 || /^(home|store|shop|welcome|brand|product)$/i.test(title) || title.toLowerCase() === hostStart;
  const hasGenericHeadings = headings.every(heading => heading.length < 10 || heading.toLowerCase() === hostStart);
  if (hasGenericTitle && hasGenericHeadings) {
    return true;
  }
  return $('script').length > MANY_SCRIPTS && $('body').text().trim().length < MIN_TEXT_LENGTH;
}

function isOnlyShopName(title: string, host: string): boolean {
  const lettersAndDigits = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const domain = host.replace('www.', '');
  const shopName = domain.split('.')[0];
  const lowerTitle = title.toLowerCase().trim();
  return (
    [shopName, domain].some(name => lettersAndDigits(name) === lettersAndDigits(title)) ||
    (lowerTitle.length < 20 && lowerTitle.includes(shopName))
  );
}

/** Whether a shop answered with an error, a block or a maintenance notice in place of a product. */
export function isErrorPage(html: string): boolean {
  const $ = loadPage(html);
  const title = $('title').text().trim().toLowerCase();
  if (ERROR_PHRASES.includes(title) || title === 'page not found' || title.includes('access denied')) {
    return true;
  }
  const heading = textOf($, 'h1');
  if (NOTICE.test(title) || NOTICE.test(heading)) {
    return true;
  }

  const text = $('body').text();
  if (!namesAnError(title) && !namesAnError(text)) {
    return false;
  }
  // Ordinary product pages can contain these words too, such as "404" in a product number
  const hasProductHeading = heading.length > 5 && !namesAnError(heading);
  const hasPrice = /\$\d/.test(text);
  return !hasProductHeading && !hasPrice;
}

function namesAnError(text: string): boolean {
  const lowerText = text.toLowerCase();
  return ERROR_PHRASES.some(phrase => lowerText.includes(phrase));
}

const textOf = ($: LoadedPage, selector: string): string => $(selector).first().text().trim();
