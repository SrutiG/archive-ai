import type { ProductListing } from '../../domain';
import { PageLimitError } from '../../security/pageLimits';
import { BlockedUrlError } from '../../security/urlGuard';
import { RequestError } from '../../shared/requestError';
import { scrapeProductFromUrl } from '.';

/** The scraper reports pages it cannot use with these error messages. */
const PAGE_PROBLEMS: Record<string, string> = {
  non_product_page:
    'This page appears to be blocked, unavailable, or not a product page. The site may be blocking automated access, or the page may be under maintenance.',
  store_error_page:
    'This page appears to be an error page or is temporarily unavailable. Please try again later or check if the URL is correct.',
};

/** Reads a product page, and says what is wrong in words for the user when it cannot. */
export async function readProductPage(url: string): Promise<ProductListing | null> {
  try {
    return await scrapeProductFromUrl(url);
  } catch (error) {
    if (error instanceof BlockedUrlError) {
      throw new RequestError(400, error.message, { errorType: 'blocked_url' });
    }
    if (error instanceof PageLimitError) {
      throw new RequestError(422, error.message, { errorType: 'page_limit' });
    }
    if (error instanceof Error && PAGE_PROBLEMS[error.message]) {
      throw new RequestError(404, PAGE_PROBLEMS[error.message], { errorType: error.message });
    }
    throw error;
  }
}
