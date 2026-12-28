import express from 'express';
import { handle } from '../http/handle';
import { aiLimiter, searchLimiter } from '../security/rateLimits';
import { readProductPage } from '../services/productPage/readProductPage';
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

export default router;
