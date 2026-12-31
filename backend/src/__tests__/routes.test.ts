import fs from 'fs';
import path from 'path';
import request from 'supertest';
import * as db from '../database';
import { database } from '../database/connection';
import { app } from '../app';
import { queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

type Method = 'get' | 'post' | 'put' | 'delete';

// One white pixel.
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==',
  'base64'
);

let auth: TestAuth;
let user: TestUser;

const call = (method: Method, url: string) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(user.id)}`);

const uploadedFile = (imageUrl: string) => path.join(__dirname, '../../uploads', path.basename(imageUrl));

const addItem = async (title: string, category: string) =>
  (await call('post', '/api/items').send({ title, category })).body;

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  user = await createTestUser('RouteTester');
});

afterEach(async () => {
  await cleanupTestUser(user.id);
  resetFakeAI();
  delete process.env.OPENAI_API_KEY;
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

describe('adding and editing an item', () => {
  it('reads every field of the form', async () => {
    const response = await call('post', '/api/items')
      .field('title', 'Silk Blouse')
      .field('category', 'Tops')
      .field('colors', '["ivory","ivory"," black "]')
      .field('fabrics', 'silk, cotton')
      .field('seasons', '["spring"]')
      .field('occasions', '["work"]')
      .field('formalities', '["smart-casual"]')
      .field('styleTags', '["classic"]')
      .field('silhouettes', '["V-Neck","cropped"]')
      .field('pattern', ' solid ')
      .field('fit', 'slim')
      .field('brand', 'COS')
      .field('careNotes', 'Hand wash')
      .field('measurements', '{"size":"M"}');

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      title: 'Silk Blouse',
      category: 'Tops',
      colors: ['ivory', 'black'],
      fabrics: ['silk', 'cotton'],
      seasons: ['spring'],
      occasions: ['work'],
      formalities: ['smart-casual'],
      styleTags: ['classic'],
      silhouettes: ['v-neck', 'cropped'],
      silhouette: 'v-neck',
      pattern: 'solid',
      fit: 'slim',
      brand: 'COS',
      careNotes: 'Hand wash',
      measurements: { size: 'M' },
    });
    expect((await call('get', '/api/items')).body[0]).toMatchObject({ colors: ['ivory', 'black'], fit: 'slim' });
  });

  it('fills in missing attributes from the description', async () => {
    const response = await call('post', '/api/items').send({
      title: 'Coat',
      category: 'Outerwear',
      description: 'A black oversized coat',
      fit: 'tailored',
    });
    expect(response.body).toMatchObject({ colors: ['black'], fit: 'tailored' });
  });

  it('needs a title and a category', async () => {
    expect((await call('post', '/api/items').send({ category: 'Tops' })).body.error).toBe('Title is required');
    expect((await call('post', '/api/items').send({ title: 'Tee' })).body.error).toBe('Category is required');
  });

  it('ignores measurements it cannot read', async () => {
    const response = await call('post', '/api/items').send({ title: 'Tee', category: 'Tops', measurements: '{oops' });
    expect(response.status).toBe(201);
    expect(response.body.measurements).toBeUndefined();
  });

  it('changes only the fields that were sent', async () => {
    const { body: item } = await call('post', '/api/items').send({
      title: 'Tee', category: 'Tops', colors: ['black'], brand: 'COS', fit: 'slim', description: 'Soft black tee',
    });
    const { body: updated } = await call('put', `/api/items/${item.id}`).send({ careNotes: '', colors: ['white'] });
    expect(updated).toMatchObject({ title: 'Tee', category: 'Tops', colors: ['white'], fit: 'slim', description: 'Soft black tee' });
  });

  it('keeps how comfortable an item is, and forgets the reasons that were sent empty', async () => {
    const { body: item } = await call('post', '/api/items').send({ title: 'Corset', category: 'Tops', description: 'Black corset' });
    const reasons = { comfort: 'few-minutes', discomforts: ['Digs in', 'cold zipper'], wearableWhen: 'special-occasion' };
    await call('put', `/api/items/${item.id}`).send(reasons);
    expect((await call('get', '/api/items')).body[0]).toMatchObject(reasons);

    await call('put', `/api/items/${item.id}`).send({ comfort: 'all-day', discomforts: [], wearableWhen: '' });
    const [saved] = (await call('get', '/api/items')).body;
    expect(saved).toMatchObject({ comfort: 'all-day', discomforts: [] });
    expect(saved).not.toHaveProperty('wearableWhen');
  });

  it('keeps how an item is layered', async () => {
    const { body: item } = await call('post', '/api/items').send({ title: 'Cardigan', category: 'Tops', description: 'Gray cardigan' });
    await call('put', `/api/items/${item.id}`).send({ layering: 'over' });
    expect((await call('get', '/api/items')).body[0]).toMatchObject({ layering: 'over' });
  });

  it('clears the details that were sent empty', async () => {
    const { body: item } = await call('post', '/api/items').send({
      title: 'Tee', category: 'Tops', brand: 'COS', fit: 'slim', pattern: 'solid', careNotes: 'Cold wash',
      description: 'Soft black tee', colors: ['black'], silhouettes: ['cropped'],
    });

    await call('put', `/api/items/${item.id}`).send({
      brand: '', fit: '', pattern: '', careNotes: '', description: '', colors: [], silhouettes: [],
    });

    const [saved] = (await call('get', '/api/items')).body;
    expect(saved).toEqual({ id: item.id, title: 'Tee', category: 'Tops', subCategory: item.subCategory,
      colors: [], silhouettes: [], createdAt: item.createdAt });
  });

  it('stores a photo, replaces it, and removes it with the item', async () => {
    const { body: item } = await call('post', '/api/items')
      .field('title', 'Tee')
      .field('category', 'Tops')
      .attach('photo', PHOTO, { filename: 'tee.png', contentType: 'image/png' });
    expect(item.imageUrl).toMatch(/^\/uploads\/.+-tee\.png$/);
    expect(fs.existsSync(uploadedFile(item.imageUrl))).toBe(true);

    const { body: updated } = await call('put', `/api/items/${item.id}`)
      .attach('photo', PHOTO, { filename: 'new.png', contentType: 'image/png' });
    expect(fs.existsSync(uploadedFile(item.imageUrl))).toBe(false);
    expect(fs.existsSync(uploadedFile(updated.imageUrl))).toBe(true);

    // Saved outfits still show a deleted item
    await call('delete', `/api/items/${item.id}`);
    expect(fs.existsSync(uploadedFile(updated.imageUrl))).toBe(true);
  });

  it('removes only the photo of an item', async () => {
    const { body: item } = await call('post', '/api/items')
      .field('title', 'Tee')
      .field('category', 'Tops')
      .attach('photo', PHOTO, { filename: 'tee.png', contentType: 'image/png' });

    const { body: kept } = await call('put', `/api/items/${item.id}`).field('removePhoto', 'false');
    expect(kept.imageUrl).toBe(item.imageUrl);

    const { body: updated } = await call('put', `/api/items/${item.id}`).field('removePhoto', 'true');
    expect(updated).toMatchObject({ title: 'Tee', category: 'Tops' });
    expect(updated.imageUrl).toBeUndefined();
    expect(fs.existsSync(uploadedFile(item.imageUrl))).toBe(false);
  });

  it('refuses files that are not images', async () => {
    const response = await call('post', '/api/items')
      .field('title', 'Tee')
      .field('category', 'Tops')
      .attach('photo', PHOTO, { filename: 'tee.txt', contentType: 'text/plain' });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/not a photo/);
    expect((await call('get', '/api/items')).body).toEqual([]);
  });

  it('says when a photo is too large', async () => {
    const response = await call('post', '/api/items')
      .field('title', 'Tee')
      .field('category', 'Tops')
      .attach('photo', Buffer.alloc(11 * 1024 * 1024), { filename: 'tee.png', contentType: 'image/png' });
    expect(response.status).toBe(413);
    expect(response.body.error).toMatch(/smaller than 10 MB/);
  });

  it('adds a product from search with its details', async () => {
    const response = await call('post', '/api/items/from-product').send({
      product: { title: 'Wool trousers', brand: 'COS', description: 'Grey', imageUrl: 'https://shop.example/a.jpg' },
      metadata: { colors: ['gray'], silhouettes: ['wide-leg', 'long'], fit: 'relaxed', measurements: { size: 'S' } },
    });
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      title: 'Wool trousers',
      category: 'Bottoms',
      brand: 'COS',
      imageUrl: 'https://shop.example/a.jpg',
      colors: ['gray'],
      silhouettes: ['wide-leg', 'long'],
      silhouette: 'wide-leg',
      fit: 'relaxed',
      measurements: { size: 'S' },
    });
  });
});

describe('account', () => {
  it('changes the name, but not to an empty one', async () => {
    await call('put', '/api/me').send({ name: '  Alex ' }).expect(200);
    const refused = await call('put', '/api/me').send({ name: ' ' });
    expect(refused.status).toBe(400);
    expect(refused.body.error).toBe('Please enter a name');
    expect((await call('get', '/api/me')).body.name).toBe('Alex');
  });
});

describe('outfits', () => {
  it('names the categories that are missing', async () => {
    await addItem('Black Tee', 'Tops');
    const response = await call('post', '/api/outfits/generate').send({});
    expect(response.status).toBe(400);
    expect(response.body.missingCategories).toEqual(['bottoms', 'shoes']);
  });

  it('stops at the daily limit, and starts again the next day', async () => {
    await db.getUserData(user.id);
    await db.updateUserData(user.id, 10, new Date().toDateString());
    const response = await call('post', '/api/outfits/generate').send({});
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ clicksUsed: 10, maxClicks: 10 });

    await db.updateUserData(user.id, 10, 'Thu Jan 01 2026');
    expect((await call('get', '/api/outfits/status')).body).toEqual({ clicksUsed: 0, maxClicks: 10, remaining: 10 });
  });

  it("goes by a person's own daily limit when they have one", async () => {
    await db.getUserData(user.id); // Makes the row
    await database.query('UPDATE user_data SET outfit_generations_per_day = 12 WHERE user_id = $1', [user.id]);
    await db.updateUserData(user.id, 11, new Date().toDateString());
    expect((await call('get', '/api/outfits/status')).body).toEqual({ clicksUsed: 11, maxClicks: 12, remaining: 1 });
    // Past the limit check, the empty wardrobe is what stops it
    expect((await call('post', '/api/outfits/generate').send({})).status).toBe(400);

    await db.updateUserData(user.id, 12, new Date().toDateString());
    const response = await call('post', '/api/outfits/generate').send({});
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ clicksUsed: 12, maxClicks: 12 });
  });

  it('does not use up a click when the AI fails', async () => {
    process.env.OPENAI_API_KEY = 'test';
    await addItem('Black Tee', 'Tops');
    await addItem('Blue Jeans', 'Bottoms');
    await addItem('White Sneakers', 'Shoes');
    const response = await call('post', '/api/outfits/generate').send({ prompt: 'brunch' });
    expect(response.status).toBe(503);
    expect(response.body.code).toBe('ai_unavailable');
    expect((await call('get', '/api/outfits/status')).body.clicksUsed).toBe(0);
  });

  it('shows current titles, and keeps the old title of a deleted item', async () => {
    const tee = await addItem('Black Tee', 'Tops');
    const jeans = await addItem('Blue Jeans', 'Bottoms');
    const itemIds = [tee.id, jeans.id];
    expect((await call('post', '/api/outfits/save').send({ itemIds })).status).toBe(201);
    expect((await call('post', '/api/outfits/feedback').send({ itemIds, type: 'like' })).status).toBe(201);

    await call('put', `/api/items/${tee.id}`).send({ title: 'Faded Tee' });
    await call('delete', `/api/items/${jeans.id}`);

    const [saved] = (await call('get', '/api/outfits/saved')).body;
    expect(saved).toMatchObject({ itemIds, itemTitles: ['Faded Tee', 'Blue Jeans'] });
    const [feedback] = (await call('get', '/api/outfits/feedback')).body;
    expect(feedback).toMatchObject({ itemIds, itemTitles: ['Faded Tee', 'Blue Jeans'] });
    expect(feedback.outfit.itemTitles).toEqual(['Faded Tee', 'Blue Jeans']);
  });

  it('sends a deleted item along with the saved outfits that have it, and nowhere else', async () => {
    const tee = await addItem('Black Tee', 'Tops');
    const jeans = await addItem('Blue Jeans', 'Bottoms');
    await call('post', '/api/outfits/save').send({ itemIds: [tee.id] });
    await call('post', '/api/outfits/save').send({ itemIds: [tee.id, jeans.id] });

    expect((await call('delete', `/api/items/${jeans.id}`)).status).toBe(200);

    const saved: { itemIds: string[]; deletedItems: unknown[] }[] = (await call('get', '/api/outfits/saved')).body;
    const deletedFrom = (count: number) => saved.find(({ itemIds }) => itemIds.length === count)?.deletedItems;
    expect(deletedFrom(1)).toEqual([]);
    expect(deletedFrom(2)).toEqual([expect.objectContaining({ id: jeans.id, title: 'Blue Jeans', category: 'Bottoms' })]);
    const wardrobe: { id: string }[] = (await call('get', '/api/items')).body;
    expect(wardrobe.map(({ id }) => id)).toEqual([tee.id]);
    expect((await call('put', `/api/items/${jeans.id}`).send({ title: 'Jeans' })).status).toBe(404);
    expect((await call('delete', `/api/items/${jeans.id}`)).status).toBe(404);
    expect((await call('post', '/api/outfits/save').send({ itemIds: [jeans.id] })).status).toBe(400);
  });

  it("keeps the stylist's reason and suggestions with a saved outfit", async () => {
    const tee = await addItem('Black Tee', 'Tops');
    const advice = { justification: 'Simple and sharp.', stylingSuggestions: ['Tuck it in, loosely.', 'Roll the sleeves.'], worn: [{ itemId: tee.id, how: 'back to front' }], hairTip: 'Wear it in a loose low bun.' };
    await call('post', '/api/outfits/save').send({ itemIds: [tee.id], prompt: 'Dinner', ...advice });

    const [saved] = (await call('get', '/api/outfits/saved')).body;
    expect(saved).toMatchObject({ prompt: 'Dinner', ...advice });
  });

  it('says which guide shows how to wear a piece of a new outfit', async () => {
    process.env.OPENAI_API_KEY = 'test';
    const shirt = await addItem('White Shirt', 'Tops');
    await call('put', `/api/items/${shirt.id}`).send({ subCategory: 'Button-Ups', silhouettes: '["long-sleeve","hip-length"]' });
    await addItem('Black Skirt', 'Bottoms');
    await addItem('Sandals', 'Shoes');
    const numberOf = (await db.getItemsByUser(user.id)).findIndex(({ id }) => id === shirt.id) + 1;
    const worn = [{ item: numberOf, how: 'As a strapless top, with the sleeves tied in a bow in front' }];
    queueAIResponse({ outfits: [{ items: [1, 2, 3], worn, reason: 'Bare shoulders.', tips: [] }] });

    const [outfit] = (await call('post', '/api/outfits/generate').send({ prompt: 'Dinner' })).body.outfits;
    expect(outfit.worn).toEqual([{ itemId: shirt.id, how: worn[0].how, guide: 'strapless-shirt' }]);
  });

  it('says which guide shows how to wear a piece of a saved outfit', async () => {
    const scarf = await addItem('Silk Scarf', 'Accessories');
    await call('put', `/api/items/${scarf.id}`).send({ subCategory: 'Scarf', warmth: 'lightweight' });
    const tee = await addItem('Black Tee', 'Tops');
    const worn = [scarf, tee].map(({ id }) => ({ itemId: id, how: 'As a headscarf, knotted at the nape' }));
    await call('post', '/api/outfits/save').send({ itemIds: [scarf.id, tee.id], worn });

    const guides = async () => (await call('get', '/api/outfits/saved')).body[0].worn.map(({ guide }: { guide?: string }) => guide);
    expect(await guides()).toEqual(['headscarf', undefined]);
    await call('delete', `/api/items/${scarf.id}`);
    expect(await guides()).toEqual([undefined, undefined]);
  });

  it('adds a reason to a like that is already saved', async () => {
    const tee = await addItem('Black Tee', 'Tops');
    const liked = (await call('post', '/api/outfits/feedback').send({ itemIds: [tee.id], type: 'like' })).body;

    expect((await call('put', `/api/outfits/feedback/${liked.id}`).send({ feedback: ' Easy to wear ' })).status).toBe(200);
    expect((await call('get', '/api/outfits/feedback')).body).toEqual([
      expect.objectContaining({ id: liked.id, type: 'like', feedback: 'Easy to wear' }),
    ]);
    expect((await call('put', `/api/outfits/feedback/${liked.id}`).send({ feedback: ' ' })).status).toBe(400);
    expect((await call('put', '/api/outfits/feedback/unknown').send({ feedback: 'Easy' })).status).toBe(404);
  });

  it('refuses unknown items and unknown feedback types', async () => {
    const tee = await addItem('Black Tee', 'Tops');
    const byId = await call('post', '/api/outfits/save').send({ itemIds: [tee.id, 'missing'] });
    expect(byId.status).toBe(400);
    expect(byId.body.missingItemIds).toEqual(['missing']);
    const byTitle = await call('post', '/api/outfits/feedback').send({ itemTitles: ['- black TEE', 'Gone'], type: 'like' });
    expect(byTitle.status).toBe(400);
    expect(byTitle.body.invalidItems).toEqual(['Gone']);
    expect((await call('post', '/api/outfits/feedback').send({ itemIds: [tee.id], type: 'meh' })).status).toBe(400);
  });
});

describe('explore suggestions', () => {
  it('saves new suggestions and reuses them for the rest of the day', async () => {
    process.env.OPENAI_API_KEY = 'test';
    await addItem('Black Tee', 'Tops');
    queueAIResponse({
      suggestions: [
        { title: 'Ankle Boots', category: 'Shoes', description: 'Black boots', brand: 'COS', pairsWellWith: ['Black Tee'] },
      ],
    });

    const generated = await call('post', '/api/explore/generate');
    expect(generated.status).toBe(200);
    expect(generated.body.suggestions[0]).toMatchObject({ title: 'Ankle Boots', brand: 'COS' });

    const stored = (await call('get', '/api/explore/suggestions')).body;
    expect(stored.shouldUpdate).toBe(false);
    expect(stored.suggestions[0].title).toBe('Ankle Boots');
    expect(typeof stored.suggestions[0].id).toBe('string');

    const again = await call('post', '/api/explore/generate');
    expect(again.body.message).toBe('Suggestions already generated today');
  });
});

describe('catalog', () => {
  it('lists categories and their subcategories', async () => {
    expect((await call('get', '/api/categories')).body).toContain('Tops');
    expect((await call('get', '/api/subcategories')).body).toHaveProperty('Tops');
    expect(Array.isArray((await call('get', '/api/subcategories?category=Tops')).body)).toBe(true);
  });

  it('reports that stock photos need Supabase', async () => {
    expect((await call('get', '/api/stock-photo/Tops')).status).toBe(503);
  });
});
