import express from 'express';
import { getUserFromRequest, normalizeName } from '../auth/requireAuth';
import * as db from '../database';
import { handle } from '../http/handle';
import { RequestError } from '../shared/requestError';

const router = express.Router();

router.get('/me', handle('Failed to load your account', async (req, res) => {
  const userId = getUserFromRequest(req);
  const [user, { can_grade: canGrade }] = await Promise.all([db.getUserById(userId), db.getUserData(userId)]);
  if (!user) {
    throw new RequestError(404, 'User not found');
  }
  res.json({ id: user.id, name: user.name, createdAt: user.created_at, canGrade });
}));

router.put('/me', handle('Failed to change your name', async (req, res) => {
  const name = normalizeName(req.body?.name);
  if (!name) {
    throw new RequestError(400, 'Please enter a name');
  }
  await db.renameUser(getUserFromRequest(req), name);
  res.json({ name });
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
