import { findAssignedObject, loadPage } from './security/pageLimits';
import { isAIConfigured } from './aiClient';
import type { ProductListing } from './domain';
import { findColors } from './domain/attributeKeywords';
import { extractItemMetadata } from './services/itemMetadata';
import { fetchPage } from './services/productPage/fetchPage';
import { isErrorPage } from './services/productPage/pageChecks';
import { findProductDetails } from './services/productSearch/webSearch';

const MAX_SCRAPED_TEXT_LENGTH = 2_000;

function extractInlineSchemaProduct(rawHtml: string): any | null {
  const marker = '{"@context":"https://schema.org","@type":"Product"';
  const startIdx = rawHtml.indexOf(marker);
  if (startIdx === -1) return null;

  let depth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = startIdx; i < rawHtml.length; i++) {
    const char = rawHtml[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }

    if (char === '\\') {
      escapeNext = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') {
        depth++;
      } else if (char === '}') {
        depth--;
        if (depth === 0) {
          const jsonString = rawHtml.slice(startIdx, i + 1);
          try {
            return JSON.parse(jsonString);
          } catch (error) {
            console.warn('[ProductScrape] Failed to parse inline schema product JSON:', error instanceof Error ? error.message : error);
            return null;
          }
        }
      }
    }
  }

  return null;
}

// Smart title truncation - keeps most important parts under 150 chars
function smartTruncateTitle(title: string, maxLength: number = 150): string {
  if (title.length <= maxLength) return title;
  title = title.slice(0, MAX_SCRAPED_TEXT_LENGTH); // the patterns below are slow on very long text
  
  // Remove common suffixes that can be dropped
  const suffixes = [
    / - [^-]+$/, // " - Brand Name"
    / \| [^|]+$/, // " | Brand Name"
    / \/ [^/]+$/, // " / Brand Name"
    /\s*-\s*[A-Z][a-z]+\s*$/, // " - Brand"
  ];
  
  let cleaned = title;
  for (const suffix of suffixes) {
    cleaned = cleaned.replace(suffix, '');
    if (cleaned.length <= maxLength) return cleaned.trim();
  }
  
  // If still too long, try to keep the first part (usually product name)
  // and drop the end (usually brand/descriptors)
  const parts = cleaned.split(/[|—–-]/).map(p => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    // Keep first part (product name) and truncate if needed
    let result = parts[0];
    if (result.length > maxLength) {
      // Truncate at word boundary
      result = result.slice(0, maxLength - 3);
      const lastSpace = result.lastIndexOf(' ');
      if (lastSpace > maxLength * 0.7) {
        result = result.slice(0, lastSpace);
      }
      result += '...';
    }
    return result;
  }
  
  // Last resort: truncate at word boundary
  let truncated = cleaned.slice(0, maxLength - 3);
  const lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > maxLength * 0.7) {
    truncated = truncated.slice(0, lastSpace);
  }
  return truncated + '...';
}

// Simple product page scraper (OpenGraph + fallbacks)
export async function scrapeProductFromUrl(productUrl: string): Promise<ProductListing | null> {
  const normalizedUrl = productUrl.includes('#')
    ? productUrl.slice(0, productUrl.indexOf('#'))
    : productUrl;
  // Helper to detect tracking pixels/common placeholders
  const looksLikePixel = (u: string) => {
    if (!u || u.length < 12) return true;
    const lower = u.toLowerCase();
    return /pixel|akam|spacer|transparent|1x1|data:image\/gif|tracking|beacon|analytics|\.gif(\?|$)/i.test(lower) ||
      /\/akam\/\d+\/pixel/i.test(lower) || // Gap Inc. pixel pattern
      lower.includes('pixel_') && lower.includes('akam'); // Gap Inc. specific
  };
  
  const host = new URL(normalizedUrl).hostname.toLowerCase();
  
  const html = await fetchPage(normalizedUrl);
  if (html && isErrorPage(html)) {
    throw new Error('non_product_page');
  }
  
  try {
    // If we have no HTML (e.g., headers overflow), extract from URL directly
    if (!html) {
      console.log(`[ProductScrape] No HTML available, extracting from URL only`);
      // Extract from URL - this will be handled in the catch block
      throw new Error('No HTML available - extracting from URL');
    }
    
    const $ = loadPage(html);

    // STEP 2: Extract from Open Graph / meta tags (second priority after JSON-LD)
    const ogTitle = $('meta[property="og:title"]').attr('content') || '';
    const ogImage =
      $('meta[property="og:image:secure_url"]').attr('content')
      || $('meta[property="og:image"]').attr('content')
      || '';
    const ogDesc = $('meta[property="og:description"]').attr('content') || '';
    const ogPrice = $('meta[property="product:price:amount"]').attr('content') || '';
    const twitterImage = $('meta[name="twitter:image"]').attr('content') || '';
    const linkImage = $('link[rel="image_src"]').attr('href') || '';
    const docTitle = $('title').first().text().trim();

    // Helper to resolve relative URLs to absolute
    const resolveUrl = (url: string, base: string): string => {
      if (!url || typeof url !== 'string') return url;
      // Already absolute URL
      if (url.startsWith('http://') || url.startsWith('https://')) return url;
      try {
        // Protocol-relative URL (//example.com/path)
        if (url.startsWith('//')) {
          const baseUrl = new URL(base);
          return `${baseUrl.protocol}${url}`;
        }
        // Absolute path (/path)
        if (url.startsWith('/')) {
          const baseUrl = new URL(base);
          return `${baseUrl.protocol}//${baseUrl.host}${url}`;
        }
        // Relative path (path or ./path)
        return new URL(url, base).toString();
      } catch (err) {
        // If URL resolution fails, try to construct manually for common cases
        try {
          const baseUrl = new URL(base);
          // If it looks like a malformed URL (e.g., "https:files/..."), try to fix it
          if (url.includes(':') && !url.startsWith('http')) {
            // Might be a corrupted protocol-relative URL
            const fixed = url.replace(/^https?:/, '//').replace(/^\/\//, '//');
            if (fixed.startsWith('//')) {
              return `${baseUrl.protocol}${fixed}`;
            }
          }
          // Last resort: try to construct from base
          if (url.startsWith('/')) {
            return `${baseUrl.protocol}//${baseUrl.host}${url}`;
          }
        } catch {
          // Ignore
        }
        return url; // Return original if all resolution fails
      }
    };

    // Parse JSON-LD product blocks if present
    let ldName = '';
    let ldImage = '';
    let ldBrand = '';
    let ldColor: string | undefined;
    try {
      $('script[type="application/ld+json"]').each((_, el) => {
        const raw = $(el).contents().text();
        if (!raw) return;
        const json = JSON.parse(raw);
        const items = Array.isArray(json) ? json : [json];
        for (const item of items) {
          if (item && (item['@type'] === 'Product' || (Array.isArray(item['@type']) && item['@type'].includes('Product')))) {
            if (!ldName && item.name && typeof item.name === 'string') ldName = item.name;
            // Handle various image formats in JSON-LD
            let img: string | undefined;
            if (Array.isArray(item.image)) {
              img = item.image[0];
            } else if (typeof item.image === 'string') {
              img = item.image;
            } else if (item.image && typeof item.image === 'object') {
              // Handle image object with url property
              img = item.image.url || item.image['@id'] || item.image.src;
            }
            if (!ldImage && img && typeof img === 'string') {
              // Resolve relative URLs from JSON-LD
              ldImage = resolveUrl(img, productUrl);
            }
            if (!ldBrand) {
              if (typeof item.brand === 'string') ldBrand = item.brand;
              else if (item.brand && typeof item.brand.name === 'string') ldBrand = item.brand.name;
            }
            if (!ldColor && typeof item.color === 'string') ldColor = item.color;
          }
        }
      });
      // Shopify product data (often in meta tags or script tags)
      if (host.includes('shopify') || host.includes('myshopify.com') || html.includes('Shopify.theme')) {
        // Try to find Shopify product JSON
        const shopifyJson = findAssignedObject(html, /Shopify\.theme\s*=\s*(?=\{)/i) ||
                            findAssignedObject(html, /var\s+meta\s*=\s*(?=\{)/i);
        if (shopifyJson) {
          try {
            const shopifyData = JSON.parse(shopifyJson);
            if (shopifyData.product && shopifyData.product.featured_image) {
              const shopifyImg = shopifyData.product.featured_image;
              if (!ldImage && typeof shopifyImg === 'string') {
                ldImage = resolveUrl(shopifyImg, productUrl);
              }
            }
          } catch {
            // Ignore parse errors
          }
        }
        // Also check for product JSON in script tags
        $('script').each((_, el) => {
          const content = $(el).html() || '';
          if (content.includes('"product"') && content.includes('"featured_image"')) {
            try {
              const match = content.match(/"featured_image"\s*:\s*"([^"]+)"/i);
              if (match && match[1] && !ldImage) {
                ldImage = resolveUrl(match[1], productUrl);
              }
            } catch {
              // Ignore
            }
          }
        });
      }
      
      // Retailer state blobs (best-effort)
      const stateJson =
        findAssignedObject(html, /window\.__PRELOADED_STATE__\s*=\s*(?=\{)/i) ||
        findAssignedObject(html, /window\.__STATE__\s*=\s*(?=\{)/i) ||
        findAssignedObject(html, /window\.__NEXT_DATA__\s*=\s*(?=\{)/i);
      if (stateJson) {
        try {
          const data = JSON.parse(stateJson);
          // Collect image-like URLs
          const imageCandidates: string[] = [];
          const walk = (obj: any) => {
            if (!obj || typeof obj !== 'object') return;
            for (const k of Object.keys(obj)) {
              const v = obj[k];
              if (typeof v === 'string' && v.match(/\.(png|jpe?g|webp)(\?|$)/i)) {
                imageCandidates.push(v);
              } else if (typeof v === 'object') {
                walk(v);
              }
            }
          };
          walk(data);
          const likely = imageCandidates.find(u => u.toLowerCase().includes('product') || u.toLowerCase().includes('pdp')) || imageCandidates[0];
          if (!ldImage && likely) {
            ldImage = resolveUrl(likely, productUrl);
          }
          if (!ldName && typeof (data?.name) === 'string') ldName = data.name;
        } catch {
          // ignore
        }
      }

      // Inline schema.org Product JSON without type attribute (Gap Inc. Next.js streaming)
      if (!ldName || !ldImage || !ldBrand) {
        const inlineProduct = extractInlineSchemaProduct(html);
        if (inlineProduct) {
          console.log(`[ProductScrape] Found inline schema.org Product block for ${host}`);
          if (!ldName && typeof inlineProduct.name === 'string') {
            ldName = inlineProduct.name;
          }
          if (!ldImage) {
            if (typeof inlineProduct.image === 'string') {
              ldImage = resolveUrl(inlineProduct.image, productUrl);
            } else if (Array.isArray(inlineProduct.image) && inlineProduct.image.length > 0) {
              ldImage = resolveUrl(inlineProduct.image[0], productUrl);
            } else if (inlineProduct.image && typeof inlineProduct.image === 'object') {
              const imageObj = inlineProduct.image;
              const imageUrl =
                imageObj.url ||
                imageObj['@id'] ||
                imageObj.src ||
                imageObj.PRIMARY ||
                imageObj.VIEW_LARGE_IMAGE;
              if (imageUrl && typeof imageUrl === 'string') {
                ldImage = resolveUrl(imageUrl, productUrl);
              }
            }
          }
          if (!ldBrand) {
            if (typeof inlineProduct.brand === 'string') {
              ldBrand = inlineProduct.brand;
            } else if (inlineProduct.brand && typeof inlineProduct.brand.name === 'string') {
              ldBrand = inlineProduct.brand.name;
            }
          }
          if (!ldColor && typeof inlineProduct.color === 'string') {
            ldColor = inlineProduct.color;
          }
        }
      }
    } catch {
      // Best-effort; ignore JSON parse errors
    }

    // Robust title fallback: use page h1 if OG/LD are generic
    const h1Title = ($('h1').first().text() || '').trim();
    
    // Helper function to extract inline labels (e.g., "Color: Cosmic Pearl" from Hoka pages)
    // This works for any site that uses "Label: value" format in plain text
    const extractInlineLabel = (label: string): string | null => {
      try {
        const prefix = `${label.toLowerCase()}:`;
        const startsWithLabel = (text: string) => text.slice(0, prefix.length).toLowerCase() === prefix;

        // Each element's text holds the text of everything inside it, so keep only the one that matches
        let matchingNode: string | undefined;
        $('body *').each((_, el) => {
          const text = $(el).text().trim();
          if (startsWithLabel(text)) {
            matchingNode = text;
            return false;
          }
        });
        matchingNode ??= $('body').text().split('\n').map(line => line.trim()).find(startsWithLabel);
        
        if (matchingNode) {
          // Extract value after the colon
          const parts = matchingNode.split(':');
          if (parts.length > 1) {
            const value = parts.slice(1).join(':').trim();
            // Filter out CSS values (e.g., "white;", "var(--color-text-inverse);")
            if (value.endsWith(';') || value.startsWith('var(') || value.startsWith('rgb(') || value.startsWith('#')) {
              return null;
            }
            // Clean up common separators (e.g., "Cosmic Pearl / Cosmic Pearl" -> "Cosmic Pearl")
            return value.split('/').map(v => v.trim()).filter(Boolean)[0] || value;
          }
        }
        return null;
      } catch (error) {
        return null;
      }
    };
    
    // Helper to extract product name from headings/text (for sites without structured data)
    const extractProductNameFromText = (): string | null => {
      try {
        // Try h1 first
        const h1Text = $('h1').first().text()?.trim();
        if (h1Text && h1Text.length > 5 && !h1Text.toLowerCase().includes(host.split('.')[0])) {
          // Filter out promotional text
          if (!h1Text.toLowerCase().includes('reward') && !h1Text.toLowerCase().includes('$10') && !h1Text.startsWith('$')) {
            return h1Text;
          }
        }
        
        // Try other headings
        const headings = $('h1, h2, h3').map((_, el) => $(el).text().trim()).get();
        for (const heading of headings) {
          if (heading && heading.length > 5 && !heading.toLowerCase().includes(host.split('.')[0])) {
            // Filter out promotional text
            if (heading.toLowerCase().includes('reward') || heading.toLowerCase().includes('$10') || heading.startsWith('$')) {
              continue;
            }
            // Check if it looks like a product name (not just brand, has descriptive words)
            const lower = heading.toLowerCase();
            const productKeywords = ['transport', 'gtx', 'shoe', 'boot', 'sneaker', 'pant', 'shirt', 'dress', 'skirt', 'jacket', 'sweater', 'trouser', 'top', 'vest', 'tunic'];
            if (productKeywords.some(kw => lower.includes(kw))) {
              return heading;
            }
          }
        }
        
        // For LOFT and Aerie specifically, try URL extraction first (more reliable than DOM)
        if (host.includes('loft.com')) {
          const urlObj = new URL(productUrl);
          const pathSegments = urlObj.pathname.split('/').filter(Boolean);
          // Look for segments that look like product names (not numeric, not category codes)
          const productSegments = pathSegments.filter(s => 
            !/^\d+$/.test(s) && 
            !/^catl\d+$/.test(s.toLowerCase()) &&
            !['clothing', 'sweaters', 'html'].includes(s.toLowerCase()) &&
            s.length > 5
          );
          if (productSegments.length > 0) {
            const productName = productSegments[productSegments.length - 1];
            const humanize = (s: string) =>
              s.replace(/[-_]+/g, ' ')
                .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
                .trim();
            return humanize(productName);
          }
        }
        
        // For Aerie specifically, try to find the product name in the URL path
        if (host.includes('ae.com') || host.includes('aerie')) {
          const urlObj = new URL(productUrl);
          const pathSegments = urlObj.pathname.split('/').filter(Boolean);
          // Look for segments that look like product names (not numeric IDs)
          const productSegments = pathSegments.filter(s => 
            !/^\d+$/.test(s) && 
            !/^\d{4}_\d{4}_\d{3}$/.test(s) &&
            !['en', 'us', 'p', 'aerie', 'bottoms', 'pants', 'html'].includes(s.toLowerCase()) &&
            s.length > 5
          );
          if (productSegments.length > 0) {
            const productName = productSegments[productSegments.length - 1];
            const humanize = (s: string) =>
              s.replace(/[-_]+/g, ' ')
                .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
                .trim();
            return humanize(productName);
          }
        }
        
        return null;
      } catch (error) {
        return null;
      }
    };
    
    // STEP 3: Extract from DOM text (third priority, after JSON-LD and Open Graph)
    // Domain-agnostic extraction following priority: JSON-LD → Open Graph → DOM text
    let title = '';
    
    // Priority 1: JSON-LD name
    if (ldName && ldName.length > 5) {
      title = ldName;
    }
    // Priority 2: Open Graph title
    else if (ogTitle && ogTitle.length > 5) {
      title = ogTitle;
    }
    // Priority 3: First h1 in main content area
    else {
      const h1Title = ($('h1').first().text() || '').trim();
      if (h1Title && h1Title.length > 5) {
        title = h1Title;
      }
      // Priority 4: Document title
      else if (docTitle && docTitle.length > 5) {
        title = docTitle;
      }
    }
    
    // If title is generic (just brand name or domain), try to extract from DOM
    const hostBase = host.replace('www.', '').split('.')[0];
    const titleLower = title.toLowerCase();
    const isGenericTitle = !title || 
                          title.length < 5 || 
                          titleLower === host || 
                          titleLower === host.replace('www.', '') || 
                          titleLower.includes(hostBase) ||
                          titleLower === 'features' ||
                          titleLower === 'description';
    
    if (isGenericTitle) {
      // Try to find product name in DOM using generic selectors
      const productNameSelectors = [
        '[data-product-name]',
        '.product-name',
        '.product-title',
        'h1.product-name',
        '[class*="product"][class*="name"]',
        '[class*="title"]',
        'main h1',
        '[role="main"] h1',
      ];
      
      for (const selector of productNameSelectors) {
        const found = $(selector).first().text()?.trim();
        if (found && found.length > 5) {
          const firstLine = found.split('\n')[0].trim();
          const lowerLine = firstLine.toLowerCase();
          // Filter out generic words, promotional text, and product IDs
          if (!lowerLine.includes('reward') && 
              !lowerLine.includes('$10') && 
              !firstLine.startsWith('$') &&
              !lowerLine.includes('features') &&
              !lowerLine.includes('description') &&
              !/^\d{4}_\d{4}_\d{3}$/.test(firstLine) &&
              !/^\d+$/.test(firstLine) &&
              firstLine.length > 5) {
            title = firstLine;
            console.log(`[ProductScrape] Found title via selector "${selector}": "${title}"`);
            break;
          }
        }
      }
      
      // If still generic, try to extract from URL path (domain-agnostic)
      if (isGenericTitle || title.length < 5) {
        const urlObj = new URL(productUrl);
        const pathSegments = urlObj.pathname.split('/').filter(Boolean);
        // Find descriptive segments (not numeric, not generic, not file extensions)
        const productSegments = pathSegments.filter(s => 
          !/^\d+$/.test(s) && // Not purely numeric
          !/\.html?$/i.test(s) && // Not .html files
          !/^\d{4}_\d{4}_\d{3}$/.test(s) && // Not product IDs
          !['en', 'us', 'html', 'shop', 'product', 'products', 'clothing', 'bottoms', 'pants', 'sweaters', 'gifts-for-running-lifestyle'].includes(s.toLowerCase()) &&
          s.length > 3
        );
        if (productSegments.length > 0) {
          const productName = productSegments[productSegments.length - 1];
          const humanize = (s: string) =>
            s.replace(/[-_]+/g, ' ')
              .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
              .trim();
          title = humanize(productName);
          console.log(`[ProductScrape] Extracted title from URL: "${title}"`);
        }
      }
    }
    
    // Title extraction is now complete - domain-agnostic extraction above handles all cases
    const safeTitle = smartTruncateTitle(title, 150);
    
    // DOM image fallbacks (srcset/picture/noscript/data-* attributes)
    const getLargestFromSrcset = (srcset?: string): string => {
      if (!srcset) return '';
      const parts = srcset.split(',').map(s => s.trim());
      let best = '';
      let bestW = 0;
      for (const p of parts) {
        const [u, w] = p.split(/\s+/);
        const width = parseInt((w || '').replace('w', ''), 10);
        if (u && (!Number.isNaN(width) ? width : 0) >= bestW) {
          best = u;
          bestW = Number.isNaN(width) ? bestW : width;
        } else if (u && best === '') {
          best = u;
        }
      }
      return best;
    };
    const pictureSrcset = $('picture source[srcset]').first().attr('srcset');
    const imgSrcset = $('img[srcset]').first().attr('srcset');
    const noscriptHtml = $('noscript').first().html() || '';
    let noscriptImg = '';
    if (noscriptHtml) {
      try {
        const $n = loadPage(noscriptHtml);
        noscriptImg = $n('img').attr('src') || getLargestFromSrcset($n('img').attr('srcset')) || '';
      } catch {
        // ignore
      }
    }
    const dataAttrImg =
      $('img[data-zoom-image]').attr('data-zoom-image') ||
      $('img[data-src]').attr('data-src') ||
      $('img[data-original]').attr('data-original') ||
      $('img[data-testid]').attr('src') ||
      '';
    const basicImg = $('img').first().attr('src') || '';
    const domImage =
      getLargestFromSrcset(pictureSrcset) ||
      getLargestFromSrcset(imgSrcset) ||
      noscriptImg ||
      dataAttrImg ||
      basicImg ||
      '';

    // Prioritize OpenGraph images (usually most reliable for Shopify)
    let imageUrl = (ogImage || twitterImage || linkImage || ldImage || domImage || '').trim();
    // Resolve relative URLs to absolute URLs
    if (imageUrl) {
      imageUrl = resolveUrl(imageUrl, productUrl);
      // Fix common Shopify CDN path issues
      // If URL looks like it's missing /cdn/shop/ in the path, try to fix it
      if (host.includes('shopify') || host.includes('myshopify.com') || imageUrl.includes('/products/')) {
        // If the image path looks wrong (e.g., /products/files/ instead of /cdn/shop/files/)
        if (imageUrl.includes('/products/files/')) {
          imageUrl = imageUrl.replace(/\/products\/files\//i, '/cdn/shop/files/');
        }
        // If it's /products/.../files/... try to fix to /cdn/shop/files/...
        if (imageUrl.match(/\/products\/[^\/]+\/files\//i)) {
          imageUrl = imageUrl.replace(/\/products\/[^\/]+\/files\//i, '/cdn/shop/files/');
        }
      }
      // Validate the resolved URL - reject obviously malformed URLs
      if (imageUrl && !imageUrl.match(/^https?:\/\/.+\..+/i) && !imageUrl.match(/^\/\/.+\..+/i)) {
        // URL is malformed (e.g., "https:files/..." without proper domain)
        console.log(`[ProductScrape] Rejecting malformed image URL: ${imageUrl}`);
        imageUrl = '';
      }
    }
    
    // Filter out tracking pixels/common placeholders
    if (looksLikePixel(imageUrl)) {
      // Try to select the largest plausible product image from all <img> tags
      const candidates: string[] = [];
      $('img').each((_, el) => {
        const src = $(el).attr('src') || '';
        const ds = $(el).attr('data-src') || $(el).attr('data-original') || $(el).attr('data-zoom-image') || $(el).attr('data-lazy-src') || '';
        const ss = $(el).attr('srcset') || '';
        const bestFromSet = getLargestFromSrcset(ss);
        if (src) candidates.push(src);
        if (ds) candidates.push(ds);
        if (bestFromSet) candidates.push(bestFromSet);
      });
      // Also check picture tags
      $('picture source').each((_, el) => {
        const ss = $(el).attr('srcset') || '';
        const best = getLargestFromSrcset(ss);
        if (best) candidates.push(best);
      });
      const filtered = candidates
        .map(u => resolveUrl(u.trim(), productUrl))
        .filter(u => u && !looksLikePixel(u) && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u));
      // Heuristic: prefer URLs hinting product/gallery over sprites
      const scored = filtered
        .map(u => ({
          u,
          score:
            (u.toLowerCase().includes('product') ? 5 : 0) +
            (u.toLowerCase().includes('pdp') ? 4 : 0) +
            (u.toLowerCase().includes('gallery') ? 3 : 0) +
            (u.toLowerCase().includes('media') ? 2 : 0) +
            (u.toLowerCase().includes('cdn') ? 1 : 0) +
            (u.length / 100), // tie-break on length
        }))
        .sort((a, b) => b.score - a.score);
      if (scored[0]) {
        imageUrl = scored[0].u;
      } else {
        // If still no good image, set to undefined (not empty string)
        imageUrl = '';
      }
    }
    // Final check: if still looks like pixel, reject it
    if (looksLikePixel(imageUrl)) {
      imageUrl = '';
    }
    const description = (ogDesc || '').trim().slice(0, MAX_SCRAPED_TEXT_LENGTH);

    // Try to infer brand from meta tags or domain
    let brand =
      $('meta[name="brand"]').attr('content') ||
      $('meta[property="product:brand"]').attr('content') ||
      ldBrand ||
      new URL(productUrl).hostname.replace('www.', '').split('.')[0];
    // Normalize common retailer brands - Gap Inc. brands
    if (host.includes('bananarepublic.gap.com') || host === 'bananarepublic.com') {
      brand = 'Banana Republic';
    } else if (host.includes('oldnavy.gap.com') || host === 'oldnavy.com') {
      brand = 'Old Navy';
    } else if (host.includes('gapfactory.com') || host.includes('gapfactory.gap.com')) {
      brand = 'Gap Factory';
    } else if (host.includes('gap.com') && !host.includes('oldnavy') && !host.includes('bananarepublic')) {
      brand = 'Gap';
    } else if (host.includes('hoka.com')) {
      brand = 'Hoka';
    }

    // Attempt lightweight heuristic color extraction from title
    // Note: extractInlineLabel is defined earlier in the function for use with Hoka title extraction
    const lowerTitle = title.toLowerCase() + ' ' + (description.toLowerCase() || '');
    let colors = findColors(lowerTitle);

    // Some shops name the color only in a label, such as "Color: Cosmic Pearl"
    if (!colors.length) {
      colors = findColors(extractInlineLabel('Color') || extractInlineLabel('Sale') || ldColor || '');
    }

    // Heuristic category detection (fallback before LLM)
    let heuristicCategory: string | undefined;
    const urlPath = new URL(productUrl).pathname.toLowerCase();
    const combined = `${lowerTitle} ${description.toLowerCase()} ${urlPath}`;
    
    // Check for jewelry/accessories keywords
    const jewelryKeywords = ['ring', 'necklace', 'bracelet', 'earring', 'pendant', 'chain', 'jewelry', 'accessory', 'bag', 'belt', 'hat', 'scarf', 'watch', 'sunglasses'];
    if (jewelryKeywords.some(kw => combined.includes(kw))) {
      heuristicCategory = 'Accessories';
    }
    
    // Check for bottoms keywords (skirt, pants, jeans, etc.) - these should NEVER be categorized as tops
    const bottomsKeywords = ['skirt', 'pants', 'jeans', 'trousers', 'shorts', 'leggings', 'joggers', 'sweatpants', 'culottes', 'palazzo'];
    if (!heuristicCategory && bottomsKeywords.some(kw => combined.includes(kw))) {
      heuristicCategory = 'Bottoms';
    }
    
    // Build initial result
    const base: ProductListing = {
      title: safeTitle || productUrl,
      brand,
      description,
      imageUrl: imageUrl || undefined,
      productUrl,
      category: heuristicCategory,
      rawMetadata: { source: 'scrape', og: Boolean(ogTitle || ogImage) },
      colors: colors.length ? colors : undefined,
    };

    // If image is missing or looks like a pixel, try a web search as fallback
    if (!imageUrl || looksLikePixel(imageUrl)) {
      if (isAIConfigured()) {
        try {
          console.log(`[ProductScrape] Image missing/invalid, trying web search fallback for: ${safeTitle || brand}`);
          
          // Build search query from title and brand (simple, no site restrictions)
          // If title is just the brand name, don't duplicate it
          let searchQuery = safeTitle || '';
          // For Banana Republic, if title is just brand name, try to extract product name from URL or use a generic search
          if ((host.includes('gap.com') || host.includes('bananarepublic')) && /^banana\s*republic$/i.test(searchQuery)) {
            // Try to extract category from URL parameters (e.g., nav=meganav%3AWOMEN%3AWOMEN%27S+CLOTHING%3APants)
            const urlObj = new URL(productUrl);
            const navParam = urlObj.searchParams.get('nav');
            let categoryFromUrl = '';
            if (navParam) {
              // Decode and extract category (e.g., "Pants" from "WOMEN'S CLOTHING:Pants")
              const decoded = decodeURIComponent(navParam);
              const parts = decoded.split(':');
              if (parts.length > 1) {
                categoryFromUrl = parts[parts.length - 1].toLowerCase();
              }
            }
            
            // Try to extract product name from URL path
            const urlPath = new URL(productUrl).pathname;
            const pathParts = urlPath.split('/').filter(p => p && !p.includes('.'));
            // Look for descriptive words in the path
            const descriptiveParts = pathParts.filter(p => 
              p.length > 3 && 
              !['browse', 'product', 'do', 'pid', 'vid', 'pcid', 'cid'].includes(p.toLowerCase())
            );
            
            if (categoryFromUrl) {
              // Use category from URL (e.g., "pants", "shirts", etc.)
              searchQuery = `${brand} ${categoryFromUrl}`;
            } else if (descriptiveParts.length > 0) {
              searchQuery = [brand, ...descriptiveParts].join(' ').trim();
            } else {
              // Use brand + "pants" or "clothing" as fallback
              searchQuery = `${brand} pants`;
            }
          } else if (searchQuery && searchQuery.toLowerCase() !== brand?.toLowerCase()) {
            searchQuery = [brand, safeTitle].filter(Boolean).join(' ').trim();
          } else if (brand) {
            searchQuery = brand;
          }
          if (searchQuery && searchQuery.length > 3) {
            const found = await findProductDetails(searchQuery, productUrl, url => !looksLikePixel(url));
            if (found.imageUrl) {
              base.imageUrl = found.imageUrl;
              base.rawMetadata = {
                ...base.rawMetadata,
                source: 'scrape+web_search_fallback',
                webSearchFallback: true,
              };
            }
          }
        } catch (error) {
          console.warn(`[ProductScrape] Web search fallback failed:`, error instanceof Error ? error.message : error);
        }
      }
    }

    // Optionally enrich with LLM for richer metadata (best-effort)
    try {
      const enriched = await extractItemMetadata(base.title, base.description, base.imageUrl);
      
      // If heuristic detected "Bottoms" but LLM returned "Tops", prefer heuristic (LLM made a mistake)
      let finalCategory = enriched.category || base.category;
      if (base.category === 'Bottoms' && enriched.category === 'Tops') {
        console.warn(`[ProductScrape] LLM incorrectly categorized "${base.title}" as "Tops" when it should be "Bottoms" (heuristic detected skirt/pants keywords). Using heuristic.`);
        finalCategory = 'Bottoms';
      }
      
      return {
        ...base,
        // Use LLM category if available, but prefer heuristic if it detected bottoms and LLM said tops
        category: finalCategory,
        materials: enriched.fabrics,
        colors: enriched.colors || base.colors,
        rawMetadata: {
          ...base.rawMetadata,
          llm: enriched,
        },
      };
    } catch {
      // Return base with heuristic category if LLM fails
      return base;
    }
  } catch (error) {
    console.error('[ProductScrape] Failed to scrape URL:', error);
    // Try a web search as fallback when scraping completely fails
    if (isAIConfigured()) {
      try {
        console.log(`[ProductScrape] Scrape failed, trying web search fallback for URL: ${productUrl}`);
        
        // Extract brand and product name from URL
        const urlObj = new URL(productUrl);
        const host = urlObj.hostname.toLowerCase();
        const segments = urlObj.pathname.split('/').filter(Boolean);
        let slug = segments[segments.length - 1] || '';
        
        // SSENSE-specific: URL structure is /en-us/women/product/brand/product-name-slug/product-id
        // The product name is the second-to-last segment, not the last (which is the ID)
        if (host.includes('ssense.com')) {
          if (segments.length >= 2) {
            // Check if last segment is numeric (product ID)
            const lastSegment = segments[segments.length - 1];
            if (/^\d+$/.test(lastSegment)) {
              // Use the segment before the ID as the product slug
              slug = segments[segments.length - 2] || '';
            } else {
              slug = lastSegment;
            }
          }
        } else if (/\.html?$/i.test(slug) && segments.length >= 2) {
          slug = segments[segments.length - 2];
        }
        
        const humanize = (s: string) =>
          s.replace(/[-_]+/g, ' ')
            .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
            .trim();
        
        // Infer brand from domain or URL path
        let brand = host.replace('www.', '').split('.')[0];
        // Gap Inc. brands - check specific subdomains first
        if (host.includes('bananarepublic.gap.com') || host === 'bananarepublic.com') {
          brand = 'Banana Republic';
        } else if (host.includes('oldnavy.gap.com') || host === 'oldnavy.com') {
          brand = 'Old Navy';
        } else if (host.includes('gapfactory.com') || host.includes('gapfactory.gap.com')) {
          brand = 'Gap Factory';
        } else if (host.includes('gap.com') && !host.includes('oldnavy') && !host.includes('bananarepublic')) {
          brand = 'Gap';
        } else if (host.includes('hoka.com')) {
          brand = 'Hoka';
        } else if (host.includes('gymshark.com')) {
          brand = 'Gymshark';
        } else if (host.includes('patagonia.com')) {
          brand = 'Patagonia';
        } else if (host.includes('rei.com')) {
          brand = 'REI';
        } else if (host.includes('depop.com')) {
          brand = 'Depop';
        } else if (host.includes('ssense.com')) {
          // SSENSE: brand is typically in the URL path before the product name
          // e.g., /en-us/women/product/by-far/product-name/id
          const productIndex = segments.findIndex(s => s === 'product');
          if (productIndex >= 0 && segments[productIndex + 1]) {
            brand = humanize(segments[productIndex + 1]);
          }
        }
        
        // For Gap Inc. sites, extract category from URL nav parameter
        let searchQuery = '';
        const isGapIncSite = host.includes('gap.com') || host.includes('bananarepublic') || host.includes('oldnavy') || host.includes('gapfactory');
        if (isGapIncSite) {
          const navParam = urlObj.searchParams.get('nav');
          let categoryFromUrl = '';
          if (navParam) {
            try {
              const decoded = decodeURIComponent(navParam);
              const parts = decoded.split(':');
              if (parts.length > 1) {
                categoryFromUrl = parts[parts.length - 1]; // "Pants"
              }
            } catch {
              // Ignore decode errors
            }
          }
          if (categoryFromUrl) {
            searchQuery = `${brand} ${categoryFromUrl}`;
          } else {
            searchQuery = [brand, humanize(slug)].filter(Boolean).join(' ').trim();
          }
        } else {
          searchQuery = [brand, humanize(slug)].filter(Boolean).join(' ').trim();
        }
        
        if (searchQuery && searchQuery.length > 3) {
          const found = await findProductDetails(searchQuery, productUrl, url => !looksLikePixel(url));
          if (found.imageUrl) {
            return {
              title: smartTruncateTitle(found.title || humanize(slug) || brand, 150),
              brand,
              imageUrl: found.imageUrl,
              productUrl,
              rawMetadata: {
                source: 'web_search_fallback_after_scrape_failure',
                webSearchFallback: true,
              },
            };
          }
        }
      } catch (fallbackError) {
        console.warn(`[ProductScrape] Web search fallback also failed:`, fallbackError instanceof Error ? fallbackError.message : fallbackError);
      }
    }
    
    // Last-resort heuristic for well-known domains to avoid total failure
    try {
      const urlObj = new URL(productUrl);
      const host = urlObj.hostname.toLowerCase();
      const segments = urlObj.pathname.split('/').filter(Boolean);
      let slug = segments[segments.length - 1] || '';
      
      // SSENSE-specific: extract product name from URL (not the numeric ID)
      if (host.includes('ssense.com')) {
        if (segments.length >= 2) {
          const lastSegment = segments[segments.length - 1];
          if (/^\d+$/.test(lastSegment)) {
            // Last segment is numeric ID, use the one before it
            slug = segments[segments.length - 2] || '';
          } else {
            slug = lastSegment;
          }
        }
      } else if (/\.html?$/i.test(slug) && segments.length >= 2) {
        slug = segments[segments.length - 2];
      }
      
      const humanize = (s: string) =>
        s.replace(/[-_]+/g, ' ')
          .replace(/\b([a-z])/g, (_, c) => c.toUpperCase())
          .trim();
      
      if (host.includes('hoka.com')) {
        // Extract product name from URL path
        // URL format: /en/us/gifts-for-running-lifestyle/transport-gtx/1133958.html
        // Product name is usually the second-to-last segment before the ID
        let productName = slug;
        const pathSegments = urlObj.pathname.split('/').filter(Boolean);
        if (pathSegments.length >= 2) {
          // Find the segment that looks like a product name (not numeric, not a language code, not .html)
          const productSegments = pathSegments.filter(s => 
            !/^\d+$/.test(s) && // Not purely numeric
            !/\.html?$/i.test(s) && // Not .html or .htm files
            !['en', 'us', 'gifts-for-running-lifestyle'].includes(s.toLowerCase()) &&
            s.length > 2
          );
          if (productSegments.length > 0) {
            // Use the last product-like segment (usually the product name)
            productName = productSegments[productSegments.length - 1];
          }
        }
        const fallbackTitle = humanize(productName || 'Hoka Product');
        console.log(`[ProductScrape] Hoka: Extracted title from URL: "${fallbackTitle}"`);
        const base: ProductListing = {
          title: fallbackTitle,
          brand: 'Hoka',
          productUrl,
          rawMetadata: { source: 'fallback-from-url' },
        };
        return base;
      } else if (host.includes('loft.com')) {
        // LOFT URL format: /clothing/sweaters/catl000012/relaxed-everyday-sweater/778238.html
        // Product name is usually the second-to-last segment
        let productName = slug;
        if (segments.length >= 2) {
          // Find product-like segments (not numeric IDs, not category codes)
          const productSegments = segments.filter(s => 
            !/^\d+$/.test(s) && 
            !/^catl\d+$/.test(s.toLowerCase()) &&
            !['clothing', 'sweaters', 'html'].includes(s.toLowerCase()) &&
            s.length > 2
          );
          if (productSegments.length > 0) {
            productName = productSegments[productSegments.length - 1];
          }
        }
        const fallbackTitle = humanize(productName || 'LOFT Product');
        console.log(`[ProductScrape] LOFT: Extracted title from URL: "${fallbackTitle}"`);
        return {
          title: fallbackTitle,
          brand: 'LOFT',
          productUrl,
          rawMetadata: { source: 'fallback-from-url-blocked' },
        };
      } else if (host.includes('hm.com') || host.includes('h&m')) {
        // H&M URL format: /en_us/productpage.0983240057.html
        // Product name is in the URL slug or we need to use web search
        const fallbackTitle = humanize(slug || 'H&M Product');
        console.log(`[ProductScrape] H&M: Extracted title from URL: "${fallbackTitle}"`);
        return {
          title: fallbackTitle,
          brand: 'H&M',
          productUrl,
          rawMetadata: { source: 'fallback-from-url-blocked' },
        };
      } else if (host.includes('urbanoutfitters.com')) {
        // Urban Outfitters URL format: /shop/out-from-under-diana-layering-lace-trim-henley-top
        // Product name is in the URL path
        let productName = slug;
        if (segments.length >= 2 && segments[0] === 'shop') {
          // Product name is after /shop/
          productName = segments.slice(1).join('-');
        }
        const fallbackTitle = humanize(productName || 'Urban Outfitters Product');
        console.log(`[ProductScrape] Urban Outfitters: Extracted title from URL: "${fallbackTitle}"`);
        return {
          title: fallbackTitle,
          brand: 'Urban Outfitters',
          productUrl,
          rawMetadata: { source: 'fallback-from-url-blocked' },
        };
      } else if (host.includes('ssense.com')) {
        // Extract brand from URL path: /en-us/women/product/brand/product-name/id
        let brand = 'SSENSE';
        const productIndex = segments.findIndex(s => s === 'product');
        if (productIndex >= 0 && segments[productIndex + 1]) {
          brand = humanize(segments[productIndex + 1]);
        }
        const fallbackTitle = humanize(slug || `${brand} Product`);
        
        // Extract color from product slug (e.g., "black-maxi-cush..." -> "black")
        const slugLower = slug.toLowerCase();
        const colors = findColors(slug);
        
        // Heuristic category detection for SSENSE fallback
        let heuristicCategory: string | undefined;
        const combined = `${fallbackTitle.toLowerCase()} ${slugLower}`;
        const bottomsKeywords = ['skirt', 'pants', 'jeans', 'trousers', 'shorts', 'leggings', 'joggers', 'sweatpants', 'culottes', 'palazzo'];
        if (bottomsKeywords.some(kw => combined.includes(kw))) {
          heuristicCategory = 'Bottoms';
        }
        
        const base: ProductListing = {
          title: fallbackTitle,
          brand,
          productUrl,
          category: heuristicCategory,
          colors: colors.length > 0 ? colors : undefined,
          rawMetadata: { source: 'fallback-from-url' },
        };
        
        // Try to enrich with LLM if available
        try {
          const enriched = await extractItemMetadata(base.title, undefined, undefined);
          let finalCategory = enriched.category || base.category;
          // If heuristic detected "Bottoms" but LLM returned "Tops", prefer heuristic
          if (base.category === 'Bottoms' && enriched.category === 'Tops') {
            console.warn(`[ProductScrape] LLM incorrectly categorized "${base.title}" as "Tops" when it should be "Bottoms" (heuristic detected skirt/pants keywords). Using heuristic.`);
            finalCategory = 'Bottoms';
          }
          return {
            ...base,
            category: finalCategory,
            materials: enriched.fabrics,
            colors: enriched.colors || base.colors,
            rawMetadata: {
              ...base.rawMetadata,
              llm: enriched,
            },
          };
        } catch {
          return base;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }
}
