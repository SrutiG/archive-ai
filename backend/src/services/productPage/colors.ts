import type { WardrobeItem } from '../../domain';
import { findColors } from '../../domain/attributeKeywords';
import type { LoadedPage } from '../../security/pageLimits';

/** Reads the colors from the product's own words, or else from a label such as "Color: Cosmic Pearl". */
export function findPageColors(
  $: LoadedPage,
  productText: string,
  publishedColor: string | undefined
): WardrobeItem['colors'] {
  const named = findColors(productText);
  if (named.length > 0) {
    return named;
  }
  const labelled = findColors(readLabel($, 'color') || readLabel($, 'sale') || publishedColor || '');
  return labelled.length > 0 ? labelled : undefined;
}

function readLabel($: LoadedPage, label: string): string | undefined {
  const startsWithLabel = (text: string) => text.slice(0, label.length + 1).toLowerCase() === `${label}:`;

  // Each element's text holds the text of everything inside it, so stop at the first that matches
  let labelledText: string | undefined;
  $('body *').each((_, element) => {
    const text = $(element).text().trim();
    if (startsWithLabel(text)) {
      labelledText = text;
      return false;
    }
  });
  labelledText ??= $('body').text().split('\n').map(line => line.trim()).find(startsWithLabel);

  const value = labelledText?.slice(label.length + 1).trim();
  const isStyleRule = value && /;$|^var\(|^rgb\(|^#/.test(value);
  return isStyleRule ? undefined : value?.split('/').find(part => part.trim());
}
