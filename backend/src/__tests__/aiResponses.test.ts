import request from 'supertest';
import type { Express } from 'express';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import type { TestAuth, TestUser } from './helpers';

// The OpenAI client is only created when a key is present at import time, so the
// app is loaded after setting a placeholder key. setup.ts replaces the client itself.
let app: Express;
let db: typeof import('../database');
let helpers: typeof import('./helpers');
let user: TestUser;
let auth: TestAuth;

beforeAll(async () => {
  process.env.OPENAI_API_KEY = 'fake-key-for-tests';
  db = await import('../database');
  helpers = await import('./helpers');
  auth = await helpers.startTestAuth();
  ({ app } = await import('../app'));
  await db.initializeSchema();
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

beforeEach(async () => {
  resetFakeAI();
  user = await helpers.createTestUser('AITestUser');
});

afterEach(async () => {
  await helpers.cleanupTestUser(user.id);
});

const post = (endpoint: string, body: object) =>
  request(app).post(endpoint).set('Authorization', `Bearer ${auth.token(user.id)}`).send(body);

describe('Quick entry with AI', () => {
  it('finds the items the AI returns', async () => {
    queueAIResponse({
      items: [
        { title: 'cream cable knit sweater', category: 'Tops', description: 'Chunky cream knit' },
        { title: 'black trench coat', category: 'Outerwear', description: 'Belted black trench' },
      ],
    });

    const response = await post('/api/found-items/from-text', { text: 'my cream sweater and that trench' });

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      expect.objectContaining({ title: 'Cream Cable Knit Sweater', category: 'Tops' }),
      expect.objectContaining({ title: 'Black Trench Coat', category: 'Outerwear' }),
    ]);
    expect(fakeCreateCompletion).toHaveBeenCalled();
  });

  it('tidies the titles, and lists each item once', async () => {
    queueAIResponse({
      items: [
        { title: '- red  wool coat.', category: 'Outerwear', description: '' },
        { title: 'Red Wool Coat', category: 'Outerwear', description: 'The same coat' },
        { title: '  ', category: 'Tops', description: 'No name' },
      ],
    });

    const { body } = await post('/api/found-items/from-text', { text: 'red wool coat, and my red wool coat' });

    expect(body.items.map((item: { title: string }) => item.title)).toEqual(['Red Wool Coat']);
    expect(body.items[0].description).toBe('Red Wool Coat');
  });

  it.each([
    ['fails', () => undefined, 503],
    ['returns invalid JSON', () => queueAIResponse('Sure! Here are your items:'), 502],
  ])('reports an error when the AI %s', async (_case, arrange, status) => {
    arrange();

    const response = await post('/api/found-items/from-text', { text: 'red wool scarf, blue denim jacket' });

    expect(response.status).toBe(status);
    expect(response.body.error).toContain('AI service');
  });

  it('finds nothing in text that only introduces a list', async () => {
    queueAIResponse({ items: [] });
    const response = await post('/api/found-items/from-text', { text: 'I have two items' });
    expect(response.body).toEqual({ items: [] });
  });

  it.each([['empty', '   '], ['too long', 'a'.repeat(2_001)]])('refuses text that is %s', async (_case, text) => {
    expect((await post('/api/found-items/from-text', { text })).status).toBe(400);
    expect(fakeCreateCompletion).not.toHaveBeenCalled();
  });
});

describe('Outfit generation with AI', () => {
  const wardrobe = [
    { title: 'White Silk Blouse', category: 'Tops' },
    { title: 'Black Wool Trousers', category: 'Bottoms' },
    { title: 'Brown Leather Loafers', category: 'Shoes' },
  ];

  beforeEach(async () => {
    for (const [index, item] of wardrobe.entries()) {
      await db.insertItem(
        { ...item, id: `${user.id}-${index}`, createdAt: new Date().toISOString() },
        user.id
      );
    }
  });

  it('returns the outfit the AI suggests', async () => {
    queueAIResponse({
      outfits: [
        {
          items: [1, 2, 3],
          reason: 'Fake AI justification',
          tips: [{ about: [1], tip: 'Tuck in the blouse' }],
        },
      ],
    });

    const response = await post('/api/outfits/generate', { prompt: 'client meeting' });

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).toContain('Fake AI justification');
    expect(response.body.warning).toContain("We couldn't find 5 outfits this time");
  });

  it('suggests adding clothes for a short set only when the wardrobe is small', async () => {
    queueAIResponse({ outfits: [{ items: [1, 2, 3], reason: 'Works', tips: [] }] });
    expect((await post('/api/outfits/generate', {})).body.warning).toContain('Add more of your clothes');

    for (let number = 1; number <= 25; number++) {
      const tee = { id: `${user.id}-tee-${number}`, title: `Tee ${number}`, category: 'Tops', createdAt: new Date().toISOString() };
      await db.insertItem(tee, user.id);
    }
    const items = await db.getItemsByUser(user.id);
    const numberOf = (title: string) => items.findIndex(item => item.title === title) + 1;
    const outfit = ['Tee 1', 'Black Wool Trousers', 'Brown Leather Loafers'].map(numberOf);
    queueAIResponse({ outfits: [{ items: outfit, reason: 'Works', tips: [] }] });
    const { warning } = (await post('/api/outfits/generate', {})).body;
    expect(warning).toContain("We couldn't find 5 outfits this time");
    expect(warning).not.toContain('Add more of your clothes');
  });

  it('uses pieces that stay comfortable for as long as asked, and the ones the user picked', async () => {
    const [blouse, trousers, loafers] = wardrobe.map((_, index) => `${user.id}-${index}`);
    for (const id of [trousers, loafers]) await db.updateItem(id, { comfort: 'all-day' });
    const more = [
      { id: 'corset', title: 'Lace Corset', category: 'Tops', comfort: 'few-minutes' as const },
      { id: 'tee', title: 'Cotton Tee', category: 'Tops', comfort: 'all-day' as const },
      { id: 'coat', title: 'Wool Coat', category: 'Outerwear' },
      { id: 'parka', title: 'Stiff Parka', category: 'Outerwear', comfort: 'few-hours' as const },
    ];
    for (const { id, ...item } of more) {
      await db.insertItem({ ...item, id: `${user.id}-${id}`, createdAt: new Date().toISOString() }, user.id);
    }
    const offeredTitles = async (comfort: string, selectedItemIds: string[] = []) => {
      resetFakeAI();
      queueAIResponse({ outfits: [] });
      await post('/api/outfits/generate', { comfort, selectedItemIds });
      const prompt: string = fakeCreateCompletion.mock.calls[0][0].messages[1].content;
      return [...wardrobe, ...more].map(({ title }) => title).filter(title => prompt.includes(title));
    };

    const allDay = ['Black Wool Trousers', 'Brown Leather Loafers', 'Cotton Tee', 'Wool Coat'];
    expect(await offeredTitles('all-day')).toEqual(allDay);
    expect(await offeredTitles('all-day', [blouse])).toEqual(['White Silk Blouse', ...allDay]);
    // Nobody was asked about the blouse, so it may last
    expect(await offeredTitles('few-hours')).toEqual(['White Silk Blouse', ...allDay, 'Stiff Parka']);
    expect(await offeredTitles('any')).toContain('Lace Corset');
    expect(fakeCreateCompletion.mock.calls[0][0].messages[1].content).not.toContain('comfortable: for a few minutes');
  });
});
