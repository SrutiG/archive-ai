import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { limitText } from '../http/textLimits';
import { aiLimiter, itemLimiter, pictureLimiter } from '../security/rateLimits';
import { deleteFeedback, explainFeedback, listFeedback, saveFeedback } from '../services/feedback';
import { suggestItemUpdates } from '../services/itemUpdates';
import { generateOutfitsForUser } from '../services/outfitGeneration';
import { getOutfitPicture, listOutfitPictures } from '../services/outfitPictures';
import { getOutfitQuota } from '../services/outfitQuota';
import { deleteSavedOutfit, listSavedOutfits, saveOutfit } from '../services/savedOutfits';

const router = express.Router();

router.post('/generate', aiLimiter, limitText, handle('Failed to generate outfits', async (req, res) => {
  res.json(await generateOutfitsForUser(getUserFromRequest(req), req.body));
}));

router.get('/status', handle('Failed to fetch outfit status', async (req, res) => {
  const { clicksUsed, maxClicks } = await getOutfitQuota(getUserFromRequest(req));
  res.json({ clicksUsed, maxClicks, remaining: Math.max(0, maxClicks - clicksUsed) });
}));

router.post('/picture', pictureLimiter, handle('Failed to visualize the outfit', async (req, res) => {
  res.json(await getOutfitPicture(getUserFromRequest(req), req.body));
}));

router.get('/pictures', handle('Failed to fetch your pictures', async (req, res) => {
  res.json(await listOutfitPictures(getUserFromRequest(req)));
}));

router.get('/saved', handle('Failed to fetch saved outfits', async (req, res) => {
  res.json(await listSavedOutfits(getUserFromRequest(req)));
}));

router.post('/save', limitText, handle('Failed to save outfit', async (req, res) => {
  res.status(201).json(await saveOutfit(getUserFromRequest(req), req.body));
}));

router.delete('/saved/:id', handle('Failed to delete outfit', async (req, res) => {
  await deleteSavedOutfit(getUserFromRequest(req), req.params.id);
  res.json({ message: 'Outfit deleted successfully' });
}));

router.get('/feedback', handle('Failed to fetch feedback', async (req, res) => {
  res.json(await listFeedback(getUserFromRequest(req)));
}));

router.post('/feedback', limitText, handle('Failed to save feedback', async (req, res) => {
  res.status(201).json(await saveFeedback(getUserFromRequest(req), req.body));
}));

router.put('/feedback/:id', limitText, handle('Failed to save feedback', async (req, res) => {
  await explainFeedback(getUserFromRequest(req), req.params.id, req.body.feedback);
  res.json({ message: 'Feedback saved' });
}));

router.post('/feedback/:id/item-updates', itemLimiter, handle('Failed to look for item updates', async (req, res) => {
  res.json(await suggestItemUpdates(getUserFromRequest(req), req.params.id));
}));

router.delete('/feedback/:id', handle('Failed to delete feedback', async (req, res) => {
  await deleteFeedback(getUserFromRequest(req), req.params.id);
  res.json({ message: 'Feedback deleted successfully' });
}));

export default router;
