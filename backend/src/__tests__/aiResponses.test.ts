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
          tips: ['Tuck in the blouse'],
        },
      ],
    });

    const response = await post('/api/outfits/generate', { prompt: 'client meeting' });

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).toContain('Fake AI justification');
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(1);
  });
});
