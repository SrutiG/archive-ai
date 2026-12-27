import express from 'express';
import type { ProductListing } from '../domain';
import { handle } from '../http/handle';
import { PageLimitError } from '../security/pageLimits';
import { aiLimiter, searchLimiter } from '../security/rateLimits';
import { BlockedUrlError } from '../security/urlGuard';
import { scrapeProductFromUrl } from '../services/productPage';
import { searchProducts } from '../services/productSearch';
import { parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';

const MAX_QUERY_LENGTH = 200;

const router = express.Router();

router.get('/search', searchLimiter, handle('Failed to search products', async (req, res) => {
  const query = parseText(req.query.q);
  if (!query) {
    throw new RequestError(400, 'Search query is required');
  }
  if (query.length > MAX_QUERY_LENGTH) {
    throw new RequestError(400, `Please keep searches within ${MAX_QUERY_LENGTH} characters.`);
  }
  res.json({ results: await searchProducts(query), query, enriched: false });
}));

router.post('/ingest-url', aiLimiter, handle('Failed to ingest product from URL', async (req, res) => {
  const url = parseText(req.body?.url);
  if (!/^https?:\/\//i.test(url)) {
    throw new RequestError(400, 'Valid product URL is required');
  }
  const product = await readProductPage(url);
  if (!product) {
    throw new RequestError(422, 'Failed to scrape product page');
  }
  res.json({ product });
}));

/** The scraper reports pages it cannot use with these error messages. */
const PAGE_PROBLEMS: Record<string, string> = {
  non_product_page:
    'This page appears to be blocked, unavailable, or not a product page. The site may be blocking automated access, or the page may be under maintenance.',
  store_error_page:
    'This page appears to be an error page or is temporarily unavailable. Please try again later or check if the URL is correct.',
};

async function readProductPage(url: string): Promise<ProductListing | null> {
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

export default router;
