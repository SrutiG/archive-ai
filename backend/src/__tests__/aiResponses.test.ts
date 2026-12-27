import request from 'supertest';
import type { Express } from 'express';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import type { TestUser } from './helpers';

// The OpenAI client is only created when a key is present at import time, so the
// app is loaded after setting a placeholder key. setup.ts replaces the client itself.
let app: Express;
let db: typeof import('../database');
let helpers: typeof import('./helpers');
let user: TestUser;

beforeAll(async () => {
  process.env.OPENAI_API_KEY = 'fake-key-for-tests';
  db = await import('../database');
  helpers = await import('./helpers');
  ({ app } = await import('../index'));
  await db.initializeSchema();
});

afterAll(async () => {
  await db.closeDatabase();
});

beforeEach(async () => {
  resetFakeAI();
  user = await helpers.createTestUser('AITestUser');
});

afterEach(async () => {
  await helpers.cleanupTestUser(user.id);
});

const post = (endpoint: string, body: object) =>
  request(app).post(endpoint).set('x-user-id', user.id).send(body);

describe('Quick entry with AI', () => {
  it('creates the items the AI returns', async () => {
    queueAIResponse({
      items: [
        { title: 'cream cable knit sweater', category: 'Tops', description: 'Chunky cream knit' },
        { title: 'black trench coat', category: 'Outerwear', description: 'Belted black trench' },
      ],
    });

    const response = await post('/api/items/batch', { text: 'my cream sweater and that trench' });

    expect(response.status).toBe(201);
    expect(response.body.createdItems).toEqual([
      expect.objectContaining({ title: 'Cream Cable Knit Sweater', category: 'Tops' }),
      expect.objectContaining({ title: 'Black Trench Coat', category: 'Outerwear' }),
    ]);
    expect(fakeCreateCompletion).toHaveBeenCalled();
  });

  it.each([
    ['fails', () => undefined],
    ['returns invalid JSON', () => queueAIResponse('Sure! Here are your items:')],
  ])('falls back to the built-in parser when the AI %s', async (_case, arrange) => {
    arrange();

    const response = await post('/api/items/batch', { text: 'red wool scarf, blue denim jacket' });

    expect(response.status).toBe(201);
    expect(response.body.createdItems).toEqual([
      expect.objectContaining({ title: 'Red Wool Scarf', category: 'Accessories' }),
      expect.objectContaining({ title: 'Blue Denim Jacket', category: 'Outerwear' }),
    ]);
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
          items: wardrobe.map(item => item.title),
          justification: 'Fake AI justification',
          stylingSuggestions: ['Tuck in the blouse'],
        },
      ],
    });

    const response = await post('/api/outfits/generate', { prompt: 'client meeting' });

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.body)).toContain('Fake AI justification');
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(1);
  });
});
