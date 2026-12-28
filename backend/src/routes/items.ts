import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { groupByCategory } from '../domain/categories';
import { handle } from '../http/handle';
import { readPhoto } from '../http/photoUpload';
import { limitText } from '../http/textLimits';
import { aiLimiter, foundItemsLimiter, itemLimiter } from '../security/rateLimits';
import {
  createItem,
  createItemFromProduct,
  deleteItem,
  listItems,
  updateItem,
} from '../services/items';
import { fillInFromVersion } from '../services/listingMatches';
import { guessFabrics } from '../services/likelyFabrics';
import { RequestError } from '../shared/requestError';

const router = express.Router();

router.get('/', handle('Failed to fetch items', async (req, res) => {
  res.json(await listItems(getUserFromRequest(req)));
}));

router.get('/by-category', handle('Failed to fetch items by category', async (req, res) => {
  res.json(groupByCategory(await listItems(getUserFromRequest(req))));
}));

router.post('/', itemLimiter, readPhoto, limitText, handle('Failed to create item', async (req, res) => {
  res.status(201).json(await createItem(getUserFromRequest(req), req.body, req.file));
}));

router.post('/from-product', itemLimiter, limitText, handle('Failed to add item from product', async (req, res) => {
  const { product, metadata } = req.body;
  if (!product?.title) {
    throw new RequestError(400, 'Product data is required');
  }
  res.status(201).json(await createItemFromProduct(getUserFromRequest(req), product, metadata));
}));

router.post('/likely-fabrics', aiLimiter, handle('Failed to guess what your items are made of', async (req, res) => {
  res.json(await guessFabrics(getUserFromRequest(req)));
}));

router.put('/:id', readPhoto, limitText, handle('Failed to update item', async (req, res) => {
  res.json(await updateItem(getUserFromRequest(req), req.params.id, req.body, req.file));
}));

router.post('/:id/version', foundItemsLimiter, handle("We couldn't use that listing", async (req, res) => {
  res.json(await fillInFromVersion(getUserFromRequest(req), req.params.id, req.body?.version ?? {}));
}));

router.delete('/:id', handle('Failed to delete item', async (req, res) => {
  await deleteItem(getUserFromRequest(req), req.params.id);
  res.json({ message: 'Item deleted successfully' });
}));

export default router;
