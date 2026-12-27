import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { searchLimiter } from '../security/rateLimits';
import { answerMatch, findMoreMatches, listOpenMatches } from '../services/listingMatches';
import { RequestError } from '../shared/requestError';

const router = express.Router();

router.get('/', handle('Failed to load the listings we found', async (req, res) => {
  res.json(await listOpenMatches(getUserFromRequest(req)));
}));

router.post('/search', searchLimiter, handle('Failed to look for your items in shops', async (req, res) => {
  res.json(await findMoreMatches(getUserFromRequest(req)));
}));

router.post('/:itemId', handle('Failed to save your answer', async (req, res) => {
  const { isMatch } = req.body ?? {};
  if (typeof isMatch !== 'boolean') {
    throw new RequestError(400, 'Say whether this is your item.');
  }
  res.json(await answerMatch(getUserFromRequest(req), req.params.itemId, isMatch));
}));

export default router;
