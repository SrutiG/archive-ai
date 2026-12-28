import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import {
  dismissSuggestions,
  markNotOwned,
  restoreSuggestions,
  suggestPieces,
  unmarkNotOwned,
} from '../services/pieceSuggestions';

const router = express.Router();

router.get('/', handle('Failed to look for missing pieces', async (req, res) => {
  res.json(await suggestPieces(getUserFromRequest(req)));
}));

router.put('/not-owned/:kind', handle('Failed to save your answer', async (req, res) => {
  await markNotOwned(getUserFromRequest(req), req.params.kind);
  res.status(204).end();
}));

router.delete('/not-owned/:kind', handle('Failed to undo your answer', async (req, res) => {
  await unmarkNotOwned(getUserFromRequest(req), req.params.kind);
  res.status(204).end();
}));

router.put('/dismissal', handle('Failed to hide the suggestions', async (req, res) => {
  await dismissSuggestions(getUserFromRequest(req));
  res.status(204).end();
}));

router.delete('/dismissal', handle('Failed to bring back the suggestions', async (req, res) => {
  await restoreSuggestions(getUserFromRequest(req));
  res.status(204).end();
}));

export default router;
