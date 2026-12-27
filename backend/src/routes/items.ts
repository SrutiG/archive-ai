import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { groupByCategory } from '../domain/categories';
import { handle } from '../http/handle';
import { readPhoto } from '../http/photoUpload';
import { limitText } from '../http/textLimits';
import { aiLimiter, itemLimiter } from '../security/rateLimits';
import {
  createItem,
  createItemFromProduct,
  createItemsFromText,
  deleteItem,
  updateItem,
} from '../services/items';
import { parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';

const QUICK_ENTRY_CHAR_LIMIT = 800;

const router = express.Router();

router.get('/', handle('Failed to fetch items', async (req, res) => {
  res.json(await db.getItemsByUser(getUserFromRequest(req)));
}));

router.get('/by-category', handle('Failed to fetch items by category', async (req, res) => {
  const items: WardrobeItem[] = await db.getItemsByUser(getUserFromRequest(req));
  res.json(groupByCategory(items));
}));

router.post('/', itemLimiter, readPhoto, limitText, handle('Failed to create item', async (req, res) => {
  res.status(201).json(await createItem(getUserFromRequest(req), req.body, req.file));
}));

router.post('/batch', aiLimiter, handle('Failed to create wardrobe items from text.', async (req, res) => {
  const text = parseText(req.body?.text);
  if (!text) {
    throw new RequestError(400, 'Describe at least one item to add.');
  }
  if (text.length > QUICK_ENTRY_CHAR_LIMIT) {
    throw new RequestError(400, `Please keep quick entry submissions within ${QUICK_ENTRY_CHAR_LIMIT} characters.`);
  }
  res.status(201).json(await createItemsFromText(getUserFromRequest(req), text));
}));

router.post('/from-product', itemLimiter, limitText, handle('Failed to add item from product', async (req, res) => {
  const { product, metadata } = req.body;
  if (!product?.title) {
    throw new RequestError(400, 'Product data is required');
  }
  res.status(201).json(await createItemFromProduct(getUserFromRequest(req), product, metadata));
}));

router.put('/:id', readPhoto, limitText, handle('Failed to update item', async (req, res) => {
  res.json(await updateItem(getUserFromRequest(req), req.params.id, req.body, req.file));
}));

router.delete('/:id', handle('Failed to delete item', async (req, res) => {
  await deleteItem(getUserFromRequest(req), req.params.id);
  res.json({ message: 'Item deleted successfully' });
}));

export default router;
