import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { aiLimiter } from '../security/rateLimits';
import { suggestStyleRules } from '../services/ruleSuggestions';
import { addStyleRule, changeStyleRule, listStyleRules, removeStyleRule } from '../services/styleRules';

const router = express.Router();

router.get('/', handle('Failed to load your rules', async (req, res) => {
  res.json(await listStyleRules(getUserFromRequest(req)));
}));

router.post('/', handle('Failed to save your rule', async (req, res) => {
  res.json(await addStyleRule(getUserFromRequest(req), req.body));
}));

router.post('/suggestions', aiLimiter, handle('Failed to suggest rules', async (req, res) => {
  res.json(await suggestStyleRules(getUserFromRequest(req)));
}));

router.put('/:id', handle('Failed to save your rule', async (req, res) => {
  res.json(await changeStyleRule(getUserFromRequest(req), req.params.id, req.body));
}));

router.delete('/:id', handle('Failed to delete your rule', async (req, res) => {
  await removeStyleRule(getUserFromRequest(req), req.params.id);
  res.json({ success: true });
}));

export default router;
