import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import * as db from '../database';
import { handle } from '../http/handle';
import { RequestError } from '../shared/requestError';

const router = express.Router();

router.get('/me', handle('Failed to load your account', async (req, res) => {
  const user = await db.getUserById(getUserFromRequest(req));
  if (!user) {
    throw new RequestError(404, 'User not found');
  }
  res.json({ id: user.id, name: user.name, createdAt: user.created_at });
}));

router.post('/reload', handle('Failed to reload data', async (req, res) => {
  const userId = getUserFromRequest(req);
  const items = await db.getItemsByUser(userId);
  const usage = await db.getUserData(userId);
  res.json({
    message: 'Data reloaded successfully',
    itemsCount: items.length,
    clicksUsed: usage.outfit_generation_clicks,
  });
}));

export default router;
