import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { aiLimiter } from '../security/rateLimits';
import { getSuggestions, refreshSuggestions } from '../services/exploreSuggestions';

const router = express.Router();

router.get('/suggestions', handle('Failed to fetch explore suggestions', async (req, res) => {
  res.json(await getSuggestions(getUserFromRequest(req)));
}));

router.post('/generate', aiLimiter, handle('Failed to generate explore suggestions', async (req, res) => {
  res.json(await refreshSuggestions(getUserFromRequest(req), req.query.force === 'true'));
}));

export default router;
