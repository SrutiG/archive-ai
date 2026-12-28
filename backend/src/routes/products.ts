import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { searchLimiter } from '../security/rateLimits';
import { searchProducts } from '../services/productSearch';
import { getUserProfile } from '../services/userProfile';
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
  const { shopSection } = await getUserProfile(getUserFromRequest(req));
  res.json({ results: await searchProducts(query, shopSection), query, enriched: false });
}));

export default router;
