import express from 'express';
import { CATEGORIES } from '../domain/categories';
import { handle } from '../http/handle';
import { getStockPhoto } from '../services/stockPhotos';
import { listAllSubCategories } from '../wardrobeSubcategories';

const router = express.Router();

router.get('/categories', (_req, res) => {
  res.json(CATEGORIES);
});

router.get('/subcategories', (req, res) => {
  const subcategories = listAllSubCategories();
  const { category } = req.query;
  res.json((typeof category === 'string' && subcategories[category]) || subcategories);
});

router.get('/stock-photo/:category', handle('Failed to fetch stock photo', async (req, res) => {
  const { subcategory, color } = req.query;
  const stockPhoto = await getStockPhoto(
    req.params.category,
    typeof subcategory === 'string' ? subcategory : undefined,
    typeof color === 'string' ? color : undefined
  );
  res.json(stockPhoto);
}));

export default router;
