import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { getWeatherAtHome } from '../services/homeWeather';

const router = express.Router();

router.get('/', handle('Failed to load the weather', async (req, res) => {
  res.json({ weather: await getWeatherAtHome(getUserFromRequest(req)) });
}));

export default router;
