import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { limitText } from '../http/textLimits';
import { gradeOutfit, gradePicture, listPastOutfits } from '../services/pastOutfits';

const router = express.Router();

router.get('/', handle('Failed to load your past outfits', async (req, res) => {
  res.json(await listPastOutfits(getUserFromRequest(req)));
}));

router.put('/:id/grade', limitText, handle('Failed to save your grade', async (req, res) => {
  res.json(await gradeOutfit(getUserFromRequest(req), req.params.id, req.body));
}));

router.put('/pictures/:id/grade', limitText, handle('Failed to save your grade', async (req, res) => {
  res.json(await gradePicture(getUserFromRequest(req), req.params.id, req.body));
}));

export default router;
