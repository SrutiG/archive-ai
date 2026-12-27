import { findFabrics } from '../../domain/attributeKeywords';
import { loadPage, type LoadedPage } from '../../security/pageLimits';
import type { ProductData } from './productData';

const MAX_DESCRIPTION_LENGTH = 2_000;
const MAX_MATERIAL_LENGTH = 200;
/** A share of the cloth and up to four words after it, such as "80% recycled nylon". */
const SHARE_OF_CLOTH = /\b(\d{1,3})\s?%\s+([a-z]+(?:[ -][a-z]+){0,3})/gi;

/** What the shop says about the product, always with its material when the page names one. */
export function findDescription($: LoadedPage, html: string, published: ProductData): string {
  const preview = $('meta[property="og:description"]').attr('content')?.trim() ?? '';
  // The link preview is often cut short or only a slogan
  const publishedText = toPlainText(published.description ?? '');
  const description = publishedText.length > preview.length ? publishedText : preview;

  const material = (published.material ?? findComposition(html))?.trim().slice(0, MAX_MATERIAL_LENGTH);
  if (!material || description.toLowerCase().includes(material.toLowerCase())) {
    return description.slice(0, MAX_DESCRIPTION_LENGTH);
  }
  const materialNote = `Material: ${material}`;
  return `${description.slice(0, MAX_DESCRIPTION_LENGTH - materialNote.length - 1)}\n${materialNote}`.trim();
}

/** Some shops publish their description as HTML. */
const toPlainText = (text: string): string => loadPage(text).text().replace(/\s+/g, ' ').trim();

/**
 * Reads the first list of fabrics whose shares add up to 100%. Any other total is a discount, or runs
 * on into the next product on the page.
 */
function findComposition(html: string): string | undefined {
  const parts: string[] = [];
  let total = 0;
  for (const [, share, words] of html.matchAll(SHARE_OF_CLOTH)) {
    const [fabric] = findFabrics(words);
    if (!fabric) {
      continue;
    }
    parts.push(`${share}% ${fabric}`);
    total += Number(share);
    if (total >= 100) {
      return total === 100 ? parts.join(', ') : undefined;
    }
  }
  return undefined;
}
