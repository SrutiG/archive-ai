import express from 'express';
import { getUserFromRequest } from '../auth/requireAuth';
import { handle } from '../http/handle';
import { readPhoto } from '../http/photoUpload';
import { foundItemsLimiter, searchLimiter } from '../security/rateLimits';
import { describeVersion, findItemAtLink, findItemsInText, findItemsOnPhoto, findShopVersions } from '../services/foundItems';
import { parseText } from '../shared/formFields';
import { RequestError } from '../shared/requestError';

/** About forty items. The AI's answer has a limit too. */
const MAX_LIST_LENGTH = 2_000;
const MAX_DESCRIPTION_LENGTH = 300;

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

router.post('/shop-versions', searchLimiter, handle("We couldn't search the shops", async (req, res) => {
  const description = parseText(req.body?.description);
  const difference = parseText(req.body?.difference);
  if (!description) {
    throw new RequestError(400, 'Say what to look for.');
  }
  if (description.length > MAX_DESCRIPTION_LENGTH || difference.length > MAX_DESCRIPTION_LENGTH) {
    throw new RequestError(400, `Please keep it within ${MAX_DESCRIPTION_LENGTH} characters.`);
  }
  res.json({ versions: await findShopVersions(getUserFromRequest(req), description, difference) });
}));

router.post('/from-version', foundItemsLimiter, handle("We couldn't read that listing", async (req, res) => {
  res.json({ items: [await describeVersion(req.body?.version ?? {})] });
}));

export default router;
