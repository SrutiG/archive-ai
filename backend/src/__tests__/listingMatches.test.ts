import OpenAI from 'openai';
import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import { database } from '../database/connection';
import { safeFetch } from '../security/urlGuard';
import { findMoreMatches } from '../services/listingMatches';
import { searchForOneWardrobe } from '../services/listingSearchSchedule';
import { findExactListing } from '../services/productSearch/webSearch';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
jest.mock('../services/productSearch/webSearch', () => ({
  ...jest.requireActual('../services/productSearch/webSearch'),
  findExactListing: jest.fn(),
}));

// Other test files add wardrobes to the same database at the same time
jest.mock('../database', () => {
  const actual = jest.requireActual('../database');
  const getUserIdsWithItems = async () =>
    (await actual.getUserIdsWithItems()).filter((id: string) => id === user.id);
  return { ...actual, getUserIdsWithItems };
});

const PHOTO = 'https://cdn.example/trench.jpg';
const LISTING = {
  title: 'The Long Trench', brand: 'Everlane', description: 'Army green cotton trench',
  productUrl: 'https://everlane.example/trench', imageUrl: PHOTO,
};
const DETAILS = {
  category: 'Outerwear', subCategory: null, colors: ['green'], fabrics: ['cotton'], likelyFabrics: [], pattern: 'solid', silhouettes: ['collared'],
  fit: 'relaxed', warmth: 'medium', sheerness: 'opaque', formalities: ['casual'], styleTags: ['classic'], seasons: ['spring', 'fall'], occasions: ['work'],
  measurements: { size: null, shoeSize: null, waist: null, inseam: null, chest: null, length: null },
};
const SAME_PRODUCT = { productName: 'Trench', isSameProduct: 'yes' };

let auth: TestAuth;
let user: TestUser;
let other: TestUser;

const call = (method: 'get' | 'post' | 'delete', path: string, as = user) =>
  request(app)[method](path).set('Authorization', `Bearer ${auth.token(as.id)}`);
const openMatches = async (as = user) => (await call('get', '/api/listing-matches', as)).body;
const answer = (itemId: string, body: object, as = user) => call('post', `/api/listing-matches/${itemId}`, as).send(body);

let itemNumber = 0;
async function addItem(title: string, details: Partial<Parameters<typeof db.insertItem>[0]> = {}): Promise<string> {
  const id = `${user.id}-item-${++itemNumber}`;
  const createdAt = new Date(Date.UTC(2026, 0, 1, 0, itemNumber)).toISOString();
  await db.insertItem({ id, title, category: 'Outerwear', createdAt, ...details }, user.id);
  return id;
}

async function offerTrench(details = {}): Promise<string> {
  const itemId = await addItem('Everlane Trench', details);
  jest.mocked(findExactListing).mockResolvedValueOnce(LISTING);
  queueAIResponse(SAME_PRODUCT);
  queueAIResponse(DETAILS);
  await findMoreMatches(user.id);
  return itemId;
}

beforeAll(async () => {
  await db.initializeSchema();
  auth = await startTestAuth();
});
afterAll(async () => {
  await auth.close();
  await db.closeDatabase();
});
beforeEach(async () => {
  process.env.OPENAI_API_KEY = 'test';
  delete process.env.LISTING_SEARCHES_PER_DAY;
  await database.query("DELETE FROM paid_calls WHERE day LIKE '%listing searches'");
  resetFakeAI();
  jest.mocked(safeFetch).mockReset().mockRejectedValue(new Error('The shop refuses us'));
  jest.mocked(findExactListing).mockReset().mockResolvedValue(undefined);
  user = await createTestUser('Owner');
  other = await createTestUser('Someone else');
});
afterEach(async () => {
  await cleanupTestUser(user.id);
  await cleanupTestUser(other.id);
});

it('offers the listing it found, without changing the item yet', async () => {
  const itemId = await offerTrench();
  const offered = [{ itemId, listing: { title: LISTING.title, brand: 'Everlane', imageUrl: PHOTO, productUrl: LISTING.productUrl } }];

  expect(await openMatches()).toEqual(offered);
  expect((await call('get', '/api/items')).body[0].imageUrl).toBeUndefined();
  expect(await openMatches(other)).toEqual([]);
});

it('fills in only what is missing after a yes', async () => {
  const itemId = await offerTrench({ colors: ['olive'], fit: 'oversized', silhouette: 'hooded', description: 'My favorite' });
  const response = await answer(itemId, { isMatch: true });

  expect(response.status).toBe(200);
  expect(response.body.item).toMatchObject({
    title: 'Everlane Trench', description: 'My favorite', colors: ['olive'], fit: 'oversized', silhouette: 'hooded',
    brand: 'Everlane', imageUrl: PHOTO, productUrl: LISTING.productUrl, fabrics: ['cotton'], seasons: ['spring', 'fall'], occasions: ['work'],
  });
  expect(response.body.filled.sort()).toEqual(
    ['brand', 'fabrics', 'formalities', 'imageUrl', 'occasions', 'pattern', 'productUrl', 'seasons', 'sheerness', 'styleTags', 'warmth']
  );
  expect(await openMatches()).toEqual([]);
});

it('keeps the photo that an item already has', async () => {
  const itemId = await offerTrench({ imageUrl: 'https://mine.example/a.jpg' });
  expect((await answer(itemId, { isMatch: true })).body.item.imageUrl).toBe('https://mine.example/a.jpg');
});

it('remembers a no, and never offers a listing for that item again', async () => {
  const itemId = await offerTrench();
  expect((await answer(itemId, { isMatch: false })).body.filled).toEqual([]);

  expect(await findMoreMatches(user.id)).toBe(false);
  expect(await openMatches()).toEqual([]);
  expect(findExactListing).toHaveBeenCalledTimes(1);
  expect((await answer(itemId, { isMatch: true })).status).toBe(404);
});

it('looks up three items at a time, those that miss the most first, and each only once', async () => {
  await addItem('Has some', { colors: ['black'], fabrics: ['wool'] });
  await addItem('Has one', { colors: ['black'] });
  await addItem('Has a photo and one', { colors: ['black'], imageUrl: PHOTO });
  await addItem('Has nothing');

  await findMoreMatches(user.id);
  const lookedUp = jest.mocked(findExactListing).mock.calls.map(([text]) => text.split('\n')[0]);
  // The three run side by side, so their order can vary
  expect(lookedUp).toEqual(expect.arrayContaining(['Item: Has nothing', 'Item: Has one']));
  expect(lookedUp).toHaveLength(3);

  expect(await findMoreMatches(user.id)).toBe(true);
  expect(await findMoreMatches(user.id)).toBe(false);
  expect(findExactListing).toHaveBeenCalledTimes(4);
});

it('searches with the size of a bag, but not of other items', async () => {
  await addItem('Everlane Sling Bag', { category: 'Bags', measurements: { size: 'Small' } });
  await addItem('Everlane Trench', { measurements: { size: 'M' } });
  await findMoreMatches(user.id);
  expect(findExactListing).toHaveBeenCalledWith(expect.stringMatching(/Sling Bag[^]*Size: Small/));
  expect(findExactListing).not.toHaveBeenCalledWith(expect.stringContaining('Size: M'));
});

it('searches with the material of the item when it is known', async () => {
  await addItem('Everlane Sling Bag', { fabrics: ['nylon'] });
  await findMoreMatches(user.id);
  expect(findExactListing).toHaveBeenCalledWith(expect.stringContaining('Material: nylon'));
});

it('looks again after 30 days when nothing was found, but not after a no', async () => {
  await answer(await offerTrench(), { isMatch: false });
  await addItem('Rick Owens Boots');
  await findMoreMatches(user.id);
  const searchedDaysAgo = (days: number) =>
    database.query('UPDATE listing_matches SET created_at = $1 WHERE user_id = $2', [
      new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
      user.id,
    ]);

  await searchedDaysAgo(29);
  expect(await findMoreMatches(user.id)).toBe(false);

  await searchedDaysAgo(31);
  jest.mocked(findExactListing).mockClear();
  expect(await findMoreMatches(user.id)).toBe(true);
  expect(jest.mocked(findExactListing).mock.calls).toEqual([[expect.stringContaining('Rick Owens Boots')]]);
});

it('looks up items with a brand before the others', async () => {
  for (const title of ['One', 'Two', 'Three']) await addItem(title);
  await addItem('Trench', { brand: 'Everlane', colors: ['green'], fabrics: ['cotton'] });

  await findMoreMatches(user.id);
  const lookedUp = jest.mocked(findExactListing).mock.calls.map(([text]) => text.split('\n')[0]);
  expect(lookedUp).toContain('Item: Trench');
});

it('stops at the daily limit, and picks up the rest the next day', async () => {
  process.env.LISTING_SEARCHES_PER_DAY = '2';
  for (const title of ['One', 'Two', 'Three']) await addItem(title);
  await findMoreMatches(user.id);
  await findMoreMatches(user.id);
  expect(findExactListing).toHaveBeenCalledTimes(2);

  await database.query("DELETE FROM paid_calls WHERE day LIKE '%listing searches'");
  await findMoreMatches(user.id);
  expect(findExactListing).toHaveBeenCalledTimes(3);
});

it('finds a wardrobe to search by itself, and does nothing without an AI key', async () => {
  await addItem('Everlane Trench');
  delete process.env.OPENAI_API_KEY;
  await searchForOneWardrobe();
  expect(findExactListing).not.toHaveBeenCalled();

  process.env.OPENAI_API_KEY = 'test';
  await searchForOneWardrobe();
  expect(findExactListing).toHaveBeenCalledTimes(1);
  await searchForOneWardrobe();
  expect(findExactListing).toHaveBeenCalledTimes(1);
});

it('skips items that have a photo and all their details', async () => {
  await addItem('Complete', {
    imageUrl: PHOTO, colors: ['black'], fabrics: ['wool'], formalities: ['casual'], seasons: ['fall'], occasions: ['work'],
  });
  expect(await findMoreMatches(user.id)).toBe(false);
  expect(findExactListing).not.toHaveBeenCalled();
});

it('does not offer a listing that has no photo', async () => {
  await addItem('Everlane Trench');
  jest.mocked(findExactListing).mockResolvedValueOnce({ ...LISTING, imageUrl: undefined });
  await findMoreMatches(user.id);
  expect(await openMatches()).toEqual([]);
});

describe('when the listing may be another product', () => {
  async function isOffered(check: object, details = {}): Promise<boolean> {
    await addItem('Everlane Sling Bag', details);
    jest.mocked(findExactListing).mockResolvedValueOnce(LISTING);
    queueAIResponse(check);
    queueAIResponse(DETAILS);
    await findMoreMatches(user.id);
    return (await openMatches()).length > 0;
  }

  it('does not offer it for a name that fits several products of the brand', async () => {
    expect(await isOffered({ productName: null, isSameProduct: 'yes' })).toBe(false);
  });

  it('does not count a product name that only the listing has', async () => {
    expect(await isOffered({ productName: 'The Long Trench', isSameProduct: 'yes' })).toBe(false);
  });

  it.each(['no', 'unsure'])('does not offer it when the check says %s', async isSameProduct => {
    expect(await isOffered({ productName: 'Sling', isSameProduct })).toBe(false);
  });

  it('lets the photo of the item decide', async () => {
    const ownPhoto = 'https://mine.example/bag.jpg';
    expect(await isOffered({ productName: null, isSameProduct: 'yes' }, { imageUrl: ownPhoto })).toBe(true);
    const photos = fakeCreateCompletion.mock.calls[0][0].messages[1].content.flatMap(
      (part: { image_url?: { url: string } }) => part.image_url?.url ?? []
    );
    expect(photos).toEqual([PHOTO, ownPhoto]);
  });

  it('does not offer it, or pay for another search, when a photo cannot be opened', async () => {
    await addItem('Everlane Trench');
    jest.mocked(findExactListing).mockResolvedValueOnce(LISTING);
    fakeCreateCompletion.mockRejectedValueOnce(new OpenAI.APIError(400, undefined, 'Could not download the image', new Headers()));
    await findMoreMatches(user.id);
    expect(await openMatches()).toEqual([]);
    expect(await findMoreMatches(user.id)).toBe(false);
  });
});

it('tries an item again after a failed search', async () => {
  await addItem('Everlane Trench');
  jest.mocked(findExactListing).mockResolvedValueOnce(LISTING);
  fakeCreateCompletion.mockRejectedValueOnce(new Error('AI is down'));
  await expect(findMoreMatches(user.id)).rejects.toMatchObject({ code: 'unavailable' });

  jest.mocked(findExactListing).mockResolvedValueOnce(LISTING);
  queueAIResponse(SAME_PRODUCT);
  queueAIResponse(DETAILS);
  await findMoreMatches(user.id);
  expect(await openMatches()).toHaveLength(1);
});

it('refuses an answer about someone else\'s item, or one that is not yes or no', async () => {
  const itemId = await offerTrench();
  expect((await answer(itemId, { isMatch: true }, other)).status).toBe(404);
  expect((await answer(itemId, { isMatch: 'yes' })).status).toBe(400);
  expect(await openMatches()).toHaveLength(1);
});

it('forgets a listing when its item is deleted', async () => {
  const itemId = await offerTrench();
  await call('delete', `/api/items/${itemId}`);
  expect(await openMatches()).toEqual([]);
});

describe('a listing that the owner picked', () => {
  const pick = (itemId: string, version: object, as = user) => call('post', `/api/items/${itemId}/version`, as).send({ version });

  it('fills in the photo and what is missing, and corrects a guessed category', async () => {
    const itemId = await addItem('Everlane Trench', { category: 'Bottoms', subCategory: 'Other', colors: ['black'], description: 'Everlane trench.' });
    queueAIResponse(DETAILS);
    const { status, body } = await pick(itemId, LISTING);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      title: 'Everlane Trench', category: 'Outerwear', imageUrl: PHOTO, colors: ['black'], fabrics: ['cotton'], brand: 'Everlane',
      productUrl: LISTING.productUrl, description: LISTING.description,
    });
  });

  it('reads the page of the listing for more details', async () => {
    const page = '<html><head><title>The Long Trench</title><meta property="og:description" content="Shell: 68% cotton, 32% nylon. Fully lined."></head><body><h1>The Long Trench</h1><p>Add to bag</p></body></html>';
    jest.mocked(safeFetch).mockResolvedValue(new Response(page) as never);
    queueAIResponse(DETAILS);
    const { body } = await pick(await addItem('Everlane Trench', { description: 'Bought in Rome' }), LISTING);
    const [{ text }] = fakeCreateCompletion.mock.calls[0][0].messages[1].content;
    expect(text).toContain('68% cotton');
    expect(body.description).toBe('Bought in Rome');
  });

  it('links the page of the last listing they picked, and nothing that is not a web page', async () => {
    const itemId = await addItem('Everlane Trench', { productUrl: 'https://everlane.example/other' });
    queueAIResponse(DETAILS);
    expect((await pick(itemId, LISTING)).body.productUrl).toBe(LISTING.productUrl);
    queueAIResponse(DETAILS);
    expect((await pick(itemId, { ...LISTING, productUrl: 'javascript:alert(1)' })).body.productUrl).toBe(LISTING.productUrl);
  });

  it('replaces a photo that the shop may have taken down', async () => {
    const itemId = await addItem('Everlane Trench', { imageUrl: 'https://everlane.example/gone.jpg' });
    queueAIResponse(DETAILS);
    expect((await pick(itemId, LISTING)).body.imageUrl).toBe(PHOTO);
  });

  it('can be unlinked in the edit form', async () => {
    const itemId = await addItem('Everlane Trench', { productUrl: LISTING.productUrl });
    const edit = (form: object) => request(app).put(`/api/items/${itemId}`).set('Authorization', `Bearer ${auth.token(user.id)}`).send(form);
    expect((await edit({ title: 'Trench' })).body.productUrl).toBe(LISTING.productUrl);
    expect((await edit({ productUrl: 'javascript:alert(1)' })).body.productUrl).toBeUndefined();
  });

  it('keeps a category that the owner knows', async () => {
    const itemId = await addItem('Everlane Trench', { category: 'Bottoms', subCategory: 'Skirt' });
    queueAIResponse(DETAILS);
    expect((await pick(itemId, LISTING)).body).toMatchObject({ category: 'Bottoms', subCategory: 'Skirt' });
  });

  it('refuses a listing without a photo, and someone else\'s item', async () => {
    const itemId = await addItem('Everlane Trench');
    queueAIResponse(DETAILS);
    expect((await pick(itemId, { ...LISTING, imageUrl: undefined })).status).toBe(400);
    expect((await pick(itemId, LISTING, other)).status).toBe(404);
  });
});
