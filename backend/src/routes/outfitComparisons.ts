import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { aiLimiter } from '../security/rateLimits';
import { getComparisonProgress, judgeComparison, startNextComparison } from '../services/outfitComparison';

const router = express.Router();

router.get('/', handle('Failed to load the comparison', async (req, res) => {
  res.json(await getComparisonProgress(getUserFromRequest(req)));
}));

router.post('/', aiLimiter, handle('Failed to make outfits to compare', async (req, res) => {
  res.json(await startNextComparison(getUserFromRequest(req)));
}));

router.put('/:id/choice', handle('Failed to save your choice', async (req, res) => {
  res.json(await judgeComparison(getUserFromRequest(req), req.params.id, req.body?.choice));
}));

export default router;
