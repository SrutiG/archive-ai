import cors from 'cors';
import express, { type Router } from 'express';
import adminRouter from './adminRouter';
import authRouter from './auth/authRouter';
import { requireAuth } from './auth/requireAuth';
import { requestLogger } from './http/requestLogger';
import accountRoutes from './routes/account';
import catalogRoutes from './routes/catalog';
import exploreRoutes from './routes/explore';
import itemRoutes from './routes/items';
import outfitComparisonRoutes from './routes/outfitComparisons';
import outfitRoutes from './routes/outfits';
import productRoutes from './routes/products';
import profileRoutes from './routes/profile';

/** Every route here needs a signed-in user. security.test.ts checks each one. */
export const SIGNED_IN_ROUTES: Array<[path: string, router: Router]> = [
  ['/api', accountRoutes],
  ['/api', catalogRoutes],
  ['/api/items', itemRoutes],
  ['/api/products', productRoutes],
  ['/api/outfits', outfitRoutes],
  ['/api/outfit-comparisons', outfitComparisonRoutes],
  ['/api/user/profile', profileRoutes],
  ['/api/explore', exploreRoutes],
];

export const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));
app.use(requestLogger);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter); // has its own password

app.use('/api', requireAuth);
for (const [path, router] of SIGNED_IN_ROUTES) {
  app.use(path, router);
}
