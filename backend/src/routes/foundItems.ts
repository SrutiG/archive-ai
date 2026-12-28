import express from 'express';
import { handle } from '../http/handle';
import { readPhoto } from '../http/photoUpload';
import { foundItemsLimiter } from '../security/rateLimits';
import { findItemAtLink, findItemsInText, findItemsOnPhoto } from '../services/foundItems';
import { parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';

/** About forty items. The AI's answer has a limit too. */
const MAX_LIST_LENGTH = 2_000;

/** Finds items in what the user sends, for them to check. Nothing is saved until they add an item. */
const router = express.Router();

router.post('/from-text', foundItemsLimiter, handle("We couldn't read that list", async (req, res) => {
  const text = parseText(req.body?.text);
  if (!text) {
    throw new RequestError(400, 'Describe at least one item to add.');
  }
  if (text.length > MAX_LIST_LENGTH) {
    throw new RequestError(400, `Please keep a list within ${MAX_LIST_LENGTH} characters.`);
  }
  res.json({ items: await findItemsInText(text) });
}));

router.post('/from-link', foundItemsLimiter, handle("We couldn't read that link", async (req, res) => {
  const url = parseText(req.body?.url);
  if (!/^https?:\/\//i.test(url)) {
    throw new RequestError(400, 'Valid product URL is required');
  }
  res.json({ items: [await findItemAtLink(url)] });
}));

router.post('/from-photo', foundItemsLimiter, readPhoto, handle("We couldn't read that photo", async (req, res) => {
  if (!req.file) {
    throw new RequestError(400, 'Choose a photo to read.');
  }
  res.json({ items: await findItemsOnPhoto(req.file.buffer) });
}));

export default router;
