import cors from 'cors';
import express, { type Router } from 'express';
import authRouter from './auth/authRouter';
import { requireAuth } from './auth/requireAuth';
import { initializeSchema } from './database';
import { handle } from './http/handle';
import { requestLogger } from './http/requestLogger';
import accountRoutes from './routes/account';
import catalogRoutes from './routes/catalog';
import exploreRoutes from './routes/explore';
import foundItemRoutes from './routes/foundItems';
import itemRoutes from './routes/items';
import listingMatchRoutes from './routes/listingMatches';
import outfitComparisonRoutes from './routes/outfitComparisons';
import outfitRoutes from './routes/outfits';
import ownPhotoRoutes from './routes/ownPhotos';
import pastOutfitRoutes from './routes/pastOutfits';
import pieceSuggestionRoutes from './routes/pieceSuggestions';
import productRoutes from './routes/products';
import profileRoutes from './routes/profile';
import styleRuleRoutes from './routes/styleRules';
import weatherRoutes from './routes/weather';
import { getAppVersion } from './shared/appVersion';

/** Every route here needs a signed-in user. security.test.ts checks each one. */
export const SIGNED_IN_ROUTES: Array<[path: string, router: Router]> = [
  ['/api', accountRoutes],
  ['/api', catalogRoutes],
  ['/api/items', itemRoutes],
  ['/api/found-items', foundItemRoutes],
  ['/api/products', productRoutes],
  ['/api/listing-matches', listingMatchRoutes],
  ['/api/piece-suggestions', pieceSuggestionRoutes],
  ['/api/outfits', outfitRoutes],
  ['/api/outfit-comparisons', outfitComparisonRoutes],
  ['/api/past-outfits', pastOutfitRoutes],
  ['/api/style-rules', styleRuleRoutes],
  ['/api/user/profile', profileRoutes],
  ['/api/user/photos', ownPhotoRoutes],
  ['/api/explore', exploreRoutes],
  ['/api/weather', weatherRoutes],
];

export const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Render asks every few seconds, so this comes before the request log. A new version only goes live
// once this answers 200, so it must fail while the database cannot be used.
app.get('/api/health', handle('The database is not ready', async (_req, res) => {
  await initializeSchema();
  res.json({ status: 'ok', commit: getAppVersion() });
}));

app.use(requestLogger);
app.use('/api/auth', authRouter);

app.use('/api', requireAuth);
for (const [path, router] of SIGNED_IN_ROUTES) {
  app.use(path, router);
}
