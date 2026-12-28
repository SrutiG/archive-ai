import { loadPage, type LoadedPage } from '../../security/pageLimits';

/** Signs that an address on a page points at a photo of the product, and how much each one counts. */
const PRODUCT_PHOTO_HINTS: Array<[hint: string, score: number]> = [
  ['product', 5],
  ['pdp', 4],
  ['gallery', 3],
  ['media', 2],
  ['cdn', 1],
];

/** Finds the main photo of the product. `publishedPhoto` is the one from the page's product data. */
export function findPhoto($: LoadedPage, publishedPhoto: string | undefined, pageUrl: string): string | undefined {
  const mainPhoto =
    sharedPhoto($) ||
    $('meta[name="twitter:image"]').attr('content') ||
    $('link[rel="image_src"]').attr('href') ||
    publishedPhoto ||
    firstPhotoShown($) ||
    '';
  const url = correctShopifyPath(completeUrl(mainPhoto.trim(), pageUrl));
  const isWebAddress = /^(https?:)?\/\/.+\..+/i.test(url);
  return isWebAddress && isUsablePhoto(url) ? url : bestPhotoShown($, pageUrl);
}

/**
 * The photo that a page gives to sites that link to it. Some shops keep an old logo in the secure address,
 * so that one only counts when the other is not secure.
 */
function sharedPhoto($: LoadedPage): string | undefined {
  const photo = $('meta[property="og:image"]').attr('content')?.trim();
  const securePhoto = $('meta[property="og:image:secure_url"]').attr('content');
  return photo && !photo.startsWith('http:') ? photo : securePhoto || photo;
}

/** Tracking pixels and placeholders look like photos to a program. */
export function isUsablePhoto(url: string): boolean {
  return (
    url.length >= 12 &&
    !/pixel|akam|spacer|transparent|1x1|data:image\/gif|tracking|beacon|analytics|\.gif(\?|$)/i.test(url)
  );
}

/** Shops often leave their own domain out of the addresses on a page. */
export function completeUrl(url: string, pageUrl: string): string {
  if (!url || /^https?:\/\//.test(url)) {
    return url;
  }
  try {
    return new URL(url, pageUrl).toString();
  } catch {
    return url;
  }
}

/** Some Shopify themes publish a path that only works from their own photo server. */
function correctShopifyPath(url: string): string {
  return url.replace(/\/products\/(?:[^/]+\/)?files\//i, '/cdn/shop/files/');
}

function firstPhotoShown($: LoadedPage): string | undefined {
  return (
    largestInSet($('picture source[srcset]').first().attr('srcset')) ||
    largestInSet($('img[srcset]').first().attr('srcset')) ||
    photoWithoutScripts($) ||
    $('img[data-zoom-image]').attr('data-zoom-image') ||
    $('img[data-src]').attr('data-src') ||
    $('img[data-original]').attr('data-original') ||
    $('img[data-testid]').attr('src') ||
    $('img').first().attr('src')
  );
}

/** Pages that load photos by script often hold a plain copy for browsers without scripts. */
function photoWithoutScripts($: LoadedPage): string | undefined {
  const photo = loadPage($('noscript').first().html() ?? '')('img');
  return photo.attr('src') || largestInSet(photo.attr('srcset'));
}

function bestPhotoShown($: LoadedPage, pageUrl: string): string | undefined {
  const shown = $('img')
    .map((_, image) => {
      const attributes = $(image).attr() ?? {};
      return [
        attributes.src,
        attributes['data-src'] || attributes['data-original'] || attributes['data-zoom-image'] || attributes['data-lazy-src'],
        largestInSet(attributes.srcset),
      ];
    })
    .get();
  const inPictures = $('picture source')
    .map((_, source) => largestInSet($(source).attr('srcset')))
    .get();

  const [best] = [...shown, ...inPictures]
    .filter(url => Boolean(url))
    .map(url => completeUrl(url.trim(), pageUrl))
    .filter(url => isUsablePhoto(url) && /\.(png|jpe?g|webp)(\?|$)/i.test(url))
    .sort((a, b) => scorePhoto(b) - scorePhoto(a));
  return best;
}

function scorePhoto(url: string): number {
  const lowerUrl = url.toLowerCase();
  const hints = PRODUCT_PHOTO_HINTS.filter(([hint]) => lowerUrl.includes(hint));
  return hints.reduce((total, [, score]) => total + score, url.length / 100);
}

/** `srcset` lists one photo in several sizes, as "small.jpg 200w, large.jpg 900w". */
function largestInSet(srcset = ''): string {
  let largest = { url: '', size: 0 };
  for (const entry of srcset.split(',')) {
    const [url, sizeText] = entry.trim().split(/\s+/);
    const size = parseInt(sizeText, 10) || 0;
    if (url && size >= largest.size) {
      largest = { url, size };
    }
  }
  return largest.url;
}
