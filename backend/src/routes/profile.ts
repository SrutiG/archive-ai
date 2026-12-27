import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { limitText } from '../http/textLimits';
import { getUserProfile, updateUserProfile } from '../services/userProfile';

const router = express.Router();

router.get('/', handle('Failed to fetch user profile', async (req, res) => {
  res.json(await getUserProfile(getUserFromRequest(req)));
}));

router.post('/', limitText, handle('Failed to update user profile', async (req, res) => {
  res.json(await updateUserProfile(getUserFromRequest(req), req.body));
}));

export default router;
