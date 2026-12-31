import { randomUUID } from 'crypto';
import fs from 'fs';
import http from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import sharp from 'sharp';
import request from 'supertest';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

// setup.ts fakes the OpenAI client. These tests use the real one against a local server,
// so they also cover the requests it sends and how it reports errors.
jest.unmock('openai');

// Shop pages are fetched through the URL guard, which refuses the local test server. This sends
// one public-looking shop there and leaves the guard in place for every other address.
const PHOTO_SHOP = 'https://photos.example';
jest.mock('../security/urlGuard', () => {
  const actual = jest.requireActual('../security/urlGuard');
  return {
    ...actual,
    safeFetch: (url: string, init?: object) =>
      url.startsWith(PHOTO_SHOP) ? fetch(url.replace(PHOTO_SHOP, baseUrl), init) : actual.safeFetch(url, init),
  };
});

type Reply = { status?: number; body: unknown };

// A stand-in for the OpenAI API and for shop pages, so no test needs a key or the network.
let server: http.Server;
let baseUrl: string;
let requests: Array<{ path: string; body: any }> = [];
let reply: (path: string, body: any) => Reply;

let app: any;
let quickEntry: typeof import('../services/quickEntry');
let search: typeof import('../services/productSearch');
let itemMetadata: typeof import('../services/itemMetadata');
let auth: TestAuth;
let user: TestUser;
let shopVisits = 0;

const as = (req: request.Test) => req.set('Authorization', `Bearer ${auth.token(user.id)}`);

const smallPhoto = () => sharp({ create: { width: 40, height: 20, channels: 3, background: '#111' } }).jpeg().toBuffer();

const chatAnswer = (answer: unknown, finishReason = 'stop'): Reply => ({
  body: { choices: [{ finish_reason: finishReason, message: { role: 'assistant', content: JSON.stringify(answer) } }] },
});
const outage: Reply = { status: 400, body: { error: { message: 'boom' } } };

const searchAnswer = (products: unknown[], sources: string[], images: unknown[] = []): Reply => ({
  body: {
    object: 'response',
    output: [
      {
        type: 'web_search_call',
        status: 'completed',
        action: { type: 'search', queries: ['q'], sources: sources.map(url => ({ type: 'url', url })) },
        results: images,
      },
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify({ products }), annotations: [] }] },
    ],
  },
});
const product = (productUrl: string, imageUrl: string | null = null) => ({
  title: 'Boot', brand: null, description: null, price: '$90', productUrl, imageUrl,
});

beforeAll(async () => {
  server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', chunk => (raw += chunk));
    req.on('end', () => {
      if (req.url!.startsWith('/shop/')) {
        shopVisits++;
        res.setHeader('content-type', 'text/html');
        return res.end('<meta property="og:image" content="/preview.jpg">');
      }
      if (req.url === '/photo.jpg') {
        return void smallPhoto().then(photo => res.end(photo));
      }
      const body = raw ? JSON.parse(raw) : {};
      requests.push({ path: req.url!, body });
      const { status = 200, body: answer } = reply(req.url!, body);
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(answer));
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.OPENAI_BASE_URL = `${baseUrl}/v1`;

  const db = await import('../database');
  await db.initializeSchema();
  app = (await import('../app')).app;
  quickEntry = await import('../services/quickEntry');
  search = await import('../services/productSearch');
  itemMetadata = await import('../services/itemMetadata');
  auth = await startTestAuth();
  user = await createTestUser('AI features');
});

afterAll(async () => {
  const db = await import('../database');
  await cleanupTestUser(user.id);
  await db.closeDatabase();
  await auth.close();
  await new Promise(resolve => server.close(resolve));
});

beforeEach(() => {
  requests = [];
  process.env.OPENAI_API_KEY = 'test-key';
  delete process.env.SERPAPI_KEY;
  delete process.env.ETSY_API_KEY;
  reply = () => outage;
});

describe('AI requests', () => {
  it('sends the configured model without parameters GPT-6 rejects', async () => {
    reply = () => chatAnswer({ items: [{ title: 'red wool coat', category: 'Outerwear', description: 'A red coat' }] });
    const items = await quickEntry.generateWardrobeItemsFromText('a red wool coat');

    expect(items).toEqual([expect.objectContaining({ title: 'Red Wool Coat', category: 'Outerwear' })]);
    expect(requests[0].path).toBe('/v1/chat/completions');
    expect(requests[0].body).toMatchObject({ model: 'gpt-6-luna', response_format: { type: 'json_schema' } });
    expect(requests[0].body).not.toHaveProperty('temperature');
    expect(requests[0].body).not.toHaveProperty('max_tokens');
  });

  it('rejects an answer that was cut off', async () => {
    reply = () => chatAnswer({ items: [] }, 'length');
    await expect(quickEntry.generateWardrobeItemsFromText('coat')).rejects.toMatchObject({ code: 'bad_response' });
  });

  it('reports a retired model as unavailable', async () => {
    reply = () => ({ status: 404, body: { error: { message: 'gone', code: 'model_not_found' } } });
    await expect(quickEntry.generateWardrobeItemsFromText('coat')).rejects.toMatchObject({ code: 'model_unavailable' });
  });

  it('tells an empty account apart from a busy service', async () => {
    reply = () => ({ status: 429, body: { error: { message: 'No credits', type: 'insufficient_quota', code: 'credit_balance_exhausted' } } });
    await expect(quickEntry.generateWardrobeItemsFromText('coat')).rejects.toMatchObject({ code: 'quota' });

    reply = () => ({ status: 429, body: { error: { message: 'Slow down', type: 'requests', code: 'rate_limit_exceeded' } } });
    await expect(quickEntry.generateWardrobeItemsFromText('coat')).rejects.toMatchObject({ code: 'rate_limited' });
  });
});

/** Comes with each set here, because the fake AI makes one outfit from a small wardrobe. */
const TOO_FEW = "We couldn't find 5 outfits this time that suit your plan and differ enough from each other and your recent ones. Add more of your clothes to get more outfits.";

describe('AI failures reach the browser', () => {
  it('quick entry returns the error instead of guessing', async () => {
    const res = await as(request(app).post('/api/found-items/from-text')).send({ text: 'a coat' });
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ code: 'ai_unavailable', error: expect.stringContaining('AI service') });
  });

  it('a missing key is named', async () => {
    delete process.env.OPENAI_API_KEY;
    const res = await as(request(app).get('/api/products/search?q=boots'));
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('ai_not_configured');
  });

  it('outfits fail visibly and do not use up a daily click', async () => {
    for (const [title, category] of [['White Shirt', 'Tops'], ['Blue Jeans', 'Bottoms'], ['Black Boots', 'Shoes'], ['Silver Ring', 'Jewelry']]) {
      await as(request(app).post('/api/items')).send({ title, category });
    }
    const failed = await as(request(app).post('/api/outfits/generate')).send({});
    expect(failed.status).toBe(503);
    expect((await as(request(app).get('/api/outfits/status'))).body.clicksUsed).toBe(0);

    const outfit = { items: [1, 2, 3, 4], reason: 'Classic', tips: [{ about: [1], tip: 'Tuck in' }] };
    reply = () => chatAnswer({ outfits: [outfit] });
    const ok = await as(request(app).post('/api/outfits/generate')).send({});
    expect(ok.status).toBe(200);
    expect(ok.body.outfits).toHaveLength(1);
    expect(ok.body.outfits[0].justification).toBe('Classic');
    expect(ok.body.warning).toBe(TOO_FEW);
  });

  describe('outfits for the cold', () => {
    /** Owns only this wardrobe, and wears all of it at once. */
    const warningAt = async (fahrenheit: number, wardrobe: Array<{ title: string; category: string; subCategory?: string; warmth?: string }>) => {
      const { body: earlierItems } = await as(request(app).get('/api/items'));
      for (const { id } of earlierItems) await as(request(app).delete(`/api/items/${id}`));
      for (const item of wardrobe) await as(request(app).post('/api/items')).send(item);
      reply = () => chatAnswer({ fahrenheit, outfits: [{ items: wardrobe.map((_, index) => index + 1), reason: 'Warm', tips: [] }] });
      const { body } = await as(request(app).post('/api/outfits/generate')).send({});
      return body.warning;
    };
    const WINTER = [
      { title: 'Wool Sweater', category: 'Tops', warmth: 'warm' },
      { title: 'Wool Trousers', category: 'Bottoms', warmth: 'medium' },
      { title: 'Lined Boots', category: 'Shoes', subCategory: 'Boots', warmth: 'warm' },
      { title: 'Long Puffer', category: 'Outerwear', warmth: 'warm' },
      { title: 'Wool Scarf', category: 'Accessories', subCategory: 'Scarf', warmth: 'warm' },
      { title: 'Wool Beanie', category: 'Accessories', subCategory: 'Beanie', warmth: 'warm' },
      { title: 'Thin Gloves', category: 'Accessories', subCategory: 'Gloves', warmth: 'medium' },
    ];
    const SUMMER = [
      { title: 'Linen Tee', category: 'Tops', warmth: 'lightweight' },
      { title: 'Linen Shirt', category: 'Tops', warmth: 'lightweight' },
      { title: 'Linen Pants', category: 'Bottoms', warmth: 'lightweight' },
      { title: 'Canvas Sneakers', category: 'Shoes', subCategory: 'Sneakers', warmth: 'lightweight' },
      { title: 'Thin Jacket', category: 'Outerwear', warmth: 'lightweight' },
      { title: 'Cotton Tee', category: 'Tops', subCategory: 'Tees' },
    ];

    it('name what a winter wardrobe still lacks in bitter cold', async () => {
      expect(await warningAt(-20, WINTER)).toBe(
        `${TOO_FEW} ` +
          'These may not keep you warm in this weather. They have fewer layers than it calls for. ' +
          'Your wardrobe has no insulated gloves or thermal leggings for under your pants. Add any that you own. Keep your time outside short.'
      );
    });

    it('need no warning in a winter wardrobe when it is only cold', async () => {
      expect(await warningAt(40, WINTER)).toBe(TOO_FEW);
    });

    it.each([
      [-20, 'no warm coat, warm sweater, or warm boots.'],
      [20, 'no warm coat or warm sweater.'],
      [45, 'no warm sweater.'],
    ])('warn about summer clothes at %s°F, however many layers they have', async (fahrenheit, missing) => {
      expect(await warningAt(fahrenheit, SUMMER)).toContain(missing);
    });

    it('need no warning in summer clothes when it is mild', async () => {
      expect(await warningAt(70, SUMMER)).toBe(TOO_FEW);
    });
  });

  it('still saves a single item, with a warning', async () => {
    const res = await as(request(app).post('/api/items/from-product')).send({ product: { title: 'Leather boots' } });
    expect(res.status).toBe(201);
    expect(res.body.category).toBe('Shoes');
    expect(res.body.aiWarning).toContain('keyword matching');
  });

  describe('when the AI service cannot download the photo of a product', () => {
    const red = { category: 'Tops', subCategory: null, colors: ['red'], fabrics: [], likelyFabrics: [], pattern: null, silhouettes: [], fit: null, warmth: null, sheerness: null, formalities: [], styleTags: [], seasons: [], occasions: [], measurements: { size: null, shoeSize: null, waist: null, inseam: null, chest: null, length: null } };
    const sentPhotos = () => requests.map(({ body }) => body.messages[1].content[1]?.image_url.url);
    let logged: jest.SpyInstance;

    beforeEach(() => {
      logged = jest.spyOn(console, 'error').mockImplementation(() => {});
      reply = (_path, body) => (JSON.stringify(body).includes('"url":"https:') ? outage : chatAnswer(red));
    });
    afterEach(() => logged.mockRestore());

    it('sends our own copy, and reports no error', async () => {
      const link = `${PHOTO_SHOP}/photo.jpg`;
      const metadata = await itemMetadata.extractItemMetadata('Silk blouse', undefined, link);
      expect(sentPhotos()).toEqual([link, expect.stringMatching(/^data:image\/jpeg;base64,/)]);
      expect(metadata.colors).toEqual(['red']);
      expect(metadata.aiWarning).toBeUndefined();
      expect(logged).not.toHaveBeenCalled();
    });

    it('goes by the words when we cannot open it either', async () => {
      const link = 'https://blocked.example/a.jpg';
      const metadata = await itemMetadata.extractItemMetadata('Silk blouse', undefined, link);
      expect(sentPhotos()).toEqual([link, undefined]);
      expect(metadata.colors).toEqual(['red']);
      expect(metadata.fabrics).toBeUndefined();
      expect(metadata.aiWarning).toBeUndefined();
    });
  });
});

describe('product details', () => {
  const details = (category: string | null) => ({ category, subCategory: null, colors: [], fabrics: [], likelyFabrics: [], pattern: null, silhouettes: [], fit: null, warmth: null, sheerness: null, formalities: [], styleTags: [], seasons: [], occasions: [], measurements: { size: null, shoeSize: null, waist: null, inseam: null, chest: null, length: null } });

  it('believes the AI over a misleading name', async () => {
    reply = () => chatAnswer(details('Shoes'));
    expect((await itemMetadata.extractItemMetadata('The Day Glove')).category).toBe('Shoes');
  });

  it('goes by the name when the AI cannot tell', async () => {
    reply = () => chatAnswer(details(null));
    expect((await itemMetadata.extractItemMetadata('Belted Shirt Dress with Bag')).category).toBe('Dresses');
  });
});

describe('item details', () => {
  const addItem = async (title: string, description: string) =>
    (await as(request(app).post('/api/items')).send({ title, category: 'Tops', description })).body;

  /** The AI answers every field, and leaves blank what it cannot tell. */
  const readsAs = (attributes: object) => {
    reply = () =>
      chatAnswer({
        brand: null, colors: [], fabrics: [], likelyFabrics: [], silhouettes: [], pattern: null, fit: null, warmth: null, sheerness: null,
        size: null, shoeSize: null, formalities: [], styleTags: [], seasons: [], occasions: [], ...attributes,
      });
  };

  it('keeps the exact color the AI read, without a broader one from the keywords', async () => {
    readsAs({ colors: ['cream'], silhouettes: ['v-neck'] });
    const item = await addItem('Blouse', 'A relaxed cream blouse with a v-neck');
    expect(item).toMatchObject({ colors: ['cream'], silhouettes: ['v-neck'], fit: 'relaxed' });
    expect(item.aiWarning).toBeUndefined();
  });

  it('saves the fabric, from the AI or else from the words', async () => {
    readsAs({ fabrics: ['silk'] });
    expect(await addItem('Blouse', 'Washed mulberry silk, very light')).toMatchObject({ fabrics: ['silk'] });
    reply = () => outage;
    expect(await addItem('Wool Sweater', 'A warm sweater for winter')).toMatchObject({ fabrics: ['wool'] });
  });

  it.each([
    'Pairs well with leather skirts, cropped jackets.',
    'Do not pair with slim leather boots.',
    'Pair this with leather leggings and a cropped jacket',
    'Looks good over a slim leather skirt!',
  ])('does not take details from the clothes that an item goes with: "%s"', async advice => {
    readsAs({});
    const item = await addItem('Mohair Sweater', `Relaxed fit with stripes. ${advice}`);
    expect(item).toMatchObject({ fit: 'relaxed', pattern: 'striped' });
    expect(item.fabrics).toBeUndefined();
    expect(item.silhouettes).toBeUndefined();
  });

  it('does not take a cloth from the words about a piece of jewelry', async () => {
    readsAs({});
    const { body } = await as(request(app).post('/api/items')).send({
      title: 'Silver Neck Cuff', category: 'Jewelry', description: 'Shows well above a chunky knit. Leather strap.',
    });
    expect(body.fabrics).toEqual(['leather']);
  });

  it('saves how warm and how sheer an item is', async () => {
    readsAs({ warmth: 'lightweight' });
    expect(await addItem('Turtleneck', 'Thin see-through turtleneck for layering')).toMatchObject({
      warmth: 'lightweight',
      sheerness: 'sheer',
    });
  });

  it('reads an item that has only a title', async () => {
    readsAs({ brand: 'Everlane', size: 'Small', seasons: ['all-season'], occasions: ['weekend'], formalities: ['casual'] });
    const item = await addItem('Small Everlane Tee', '');
    expect(item).toMatchObject({
      brand: 'Everlane', measurements: { size: 'Small' }, seasons: ['all-season'], occasions: ['weekend'], formalities: ['casual'],
    });
    expect((await addItem('Tee', '')).description).toBeUndefined();
  });

  it('never replaces what the user entered', async () => {
    readsAs({ brand: 'Everlane', size: 'Small', colors: ['black'] });
    const { body } = await as(request(app).post('/api/items')).send({
      title: 'Tee', category: 'Tops', brand: 'COS', colors: ['navy'], measurements: { size: 'M' },
    });
    expect(body).toMatchObject({ brand: 'COS', colors: ['navy'], measurements: { size: 'M' } });
  });

  it('lets the AI see a small copy of an uploaded photo', async () => {
    readsAs({ likelyFabrics: ['leather'] });
    const photo = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#111' } }).jpeg().toBuffer();
    const { body } = await as(request(app).post('/api/items'))
      .field('title', 'Bag').field('category', 'Bags').attach('photo', photo, { filename: 'bag.jpg', contentType: 'image/jpeg' });
    fs.rmSync(path.join(__dirname, '../../uploads', path.basename(body.imageUrl)));

    expect(body).toMatchObject({ likelyFabrics: ['leather'] });
    expect(body.fabrics).toBeUndefined();
    const [, { image_url: sent }] = requests[0].body.messages[1].content;
    const [address, base64] = sent.url.split(',');
    expect(address).toBe('data:image/jpeg;base64');
    expect(await sharp(Buffer.from(base64, 'base64')).metadata()).toMatchObject({ width: 1024, height: 512 });
  });

  it('does not save a value that the app does not offer', async () => {
    readsAs({ colors: ['cosmic pearl'], pattern: 'polka_dot' });
    const item = await addItem('Blouse', 'An olive blouse with polka dots');
    expect(item).toMatchObject({ colors: ['olive'], pattern: 'polka-dot' });
    expect(item.aiWarning).toContain('keyword matching');
  });

  it('only lets the AI pick from the options of the app', async () => {
    await itemMetadata.extractItemMetadata('Silk blouse');
    const { properties } = requests[0].body.response_format.json_schema.schema;
    expect(properties.formalities.items.enum).toContain('smart-casual');
    expect(properties.colors.items.enum).toContain('olive');
  });
});

describe('finding items before they are added', () => {
  const NOTHING_READ = {
    brand: null, colors: [], fabrics: [], likelyFabrics: [], silhouettes: [], pattern: null, fit: null, warmth: null, sheerness: null,
    size: null, shoeSize: null, formalities: [], styleTags: [], seasons: [], occasions: [],
  };
  const boxed = (title: string, category: string, [left, top, right, bottom]: number[]) => ({ title, category, description: title, left, top, right, bottom });
  /** The first request lists the items, and the others read one item each. */
  const lists = (items: unknown[]) => {
    reply = (_path, { response_format: { json_schema: { name } } }) =>
      chatAnswer(name === 'attributeExtraction' ? { ...NOTHING_READ, warmth: 'warm' } : { items });
  };
  const sendPhoto = async () => {
    const photo = await sharp({ create: { width: 1000, height: 500, channels: 3, background: '#111' } }).jpeg().toBuffer();
    return as(request(app).post('/api/found-items/from-photo')).attach('photo', photo, { filename: 'rail.jpg', contentType: 'image/jpeg' });
  };
  const savedTitles = async () => (await as(request(app).get('/api/items'))).body.map((item: { title: string }) => item.title);

  it('reads a list without saving anything', async () => {
    lists([{ title: 'camel cape', category: 'Outerwear', description: 'Camel cape' }, { title: 'olive kilt', category: 'Bottoms', description: 'Olive kilt' }]);
    const { status, body } = await as(request(app).post('/api/found-items/from-text')).send({ text: 'camel cape, olive kilt' });
    expect(status).toBe(200);
    expect(body.items).toEqual([
      expect.objectContaining({ category: 'Outerwear', subCategory: 'Cape', colors: ['camel'], warmth: 'warm' }),
      expect.objectContaining({ category: 'Bottoms', colors: ['olive'], warmth: 'warm' }),
    ]);
    expect(await savedTitles()).not.toContain(body.items[0].title);
  });

  it('finds each item in a photo and reads it from its own part', async () => {
    lists([boxed('Black Tee', 'Tops', [20, 0, 480, 480]), boxed('Blue Jeans', 'Bottoms', [520, 40, 980, 460])]);
    const { body } = await sendPhoto();
    expect(body.items.map((item: { title: string; photoArea: object }) => [item.title, item.photoArea])).toEqual([
      ['Black Tee', { left: 0, top: 0, width: 0.5, height: 1 }],
      ['Blue Jeans', { left: 0.5, top: 0.04, width: 0.5, height: 0.92 }],
    ]);
    const { image_url: jeans } = requests.map(({ body: sent }) => sent.messages[1].content).find(content => content[0].text?.includes('Blue Jeans'))[1];
    expect(await sharp(Buffer.from(jeans.url.split(',')[1], 'base64')).metadata()).toMatchObject({ width: 500, height: 460 });
  });

  it('keeps the whole photo of a single item', async () => {
    lists([boxed('Black Tee', 'Tops', [200, 200, 400, 400])]);
    const { body } = await sendPhoto();
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).not.toHaveProperty('photoArea');
  });

  it('answers with no items when the photo shows no clothes', async () => {
    lists([]);
    expect((await sendPhoto()).body).toEqual({ items: [] });
    expect((await as(request(app).post('/api/found-items/from-photo'))).status).toBe(400);
  });

  it('does not pay again for details when a found item is added', async () => {
    const { status, body } = await as(request(app).post('/api/items')).send({
      title: 'Found Boots', category: 'Shoes', imageUrl: 'https://shop.example/boots.jpg', colors: ['black'], fabrics: [], likelyFabrics: ['leather'],
      silhouettes: [], pattern: '', fit: '', warmth: '', sheerness: '', brand: '', formalities: [], styleTags: [], seasons: [], occasions: [],
    });
    expect(status).toBe(201);
    expect(body).toMatchObject({ imageUrl: 'https://shop.example/boots.jpg', likelyFabrics: ['leather'] });
    expect(requests).toHaveLength(0);
  });
});

describe('a guess at the material', () => {
  const callAs = (method: 'get' | 'post' | 'put', path: string) => as(request(app)[method](path));
  const listItems = async () => (await callAs('get', '/api/items')).body as Array<{ id: string; title: string; fabrics?: string[]; likelyFabrics?: string[] }>;
  let ids: Record<string, string>;

  beforeEach(async () => {
    const db = await import('../database');
    for (const { id } of await listItems()) await db.deleteItem(id);
    // A deleted item keeps its id, so each test needs new ones
    const prefix = `${user.id}-${randomUUID()}`;
    ids = { jeans: `${prefix}-jeans`, coat: `${prefix}-coat`, ring: `${prefix}-ring`, mystery: `${prefix}-mystery` };
    const addSaved = (id: string, title: string, details: object) =>
      db.insertItem({ id, title, category: 'Bottoms', createdAt: new Date().toISOString(), ...details }, user.id);
    await addSaved(ids.jeans, 'Stretch Jeans', {});
    await addSaved(ids.coat, 'Wool Coat', { fabrics: ['wool'] });
    await addSaved(ids.ring, 'Ring', { category: 'Jewelry' });
    await addSaved(ids.mystery, 'Thing', {});
  });

  /** Items are numbered in the prompt, so this finds the number that the jeans got. */
  const guessesJeans = (_path: string, body: { messages: Array<{ content: string }> }) => {
    const line = body.messages[1].content.split('\n').find(text => text.includes('Stretch Jeans'));
    return chatAnswer({ guesses: [{ item: parseInt(line!, 10), likelyFabrics: ['cotton', 'synthetic'] }] });
  };

  it('is made once for each item without a material, and is not saved as its material', async () => {
    reply = guessesJeans;
    const { body } = await callAs('post', '/api/items/likely-fabrics');
    expect(body).toEqual({ [ids.jeans]: ['cotton', 'synthetic'], [ids.mystery]: [], [ids.ring]: [] });
    const prompt = requests[0].body.messages[1].content;
    expect(prompt).not.toContain('Wool Coat');

    const jeans = (await listItems()).find(item => item.id === ids.jeans)!;
    expect(jeans.likelyFabrics).toEqual(['cotton', 'synthetic']);
    expect(jeans.fabrics).toBeUndefined();

    expect((await callAs('post', '/api/items/likely-fabrics')).body).toEqual({});
    expect(requests).toHaveLength(1);
  });

  it('is replaced when it does not suit the item', async () => {
    const db = await import('../database');
    await db.updateItem(ids.jeans, { fabrics: ['denim'] });
    await db.updateItem(ids.mystery, { fabrics: ['wool'] });
    await db.updateItem(ids.ring, { likelyFabrics: ['synthetic'] });
    reply = () => chatAnswer({ guesses: [{ item: 1, likelyFabrics: ['metal', 'synthetic', 'pearl'] }] });

    expect((await callAs('post', '/api/items/likely-fabrics')).body).toEqual({ [ids.ring]: ['metal', 'pearl'] });
    expect((await callAs('post', '/api/items/likely-fabrics')).body).toEqual({});
  });

  it('is dropped when the user is not sure', async () => {
    reply = guessesJeans;
    await callAs('post', '/api/items/likely-fabrics');
    await callAs('put', `/api/items/${ids.jeans}`).send({ likelyFabrics: [] });
    expect((await listItems()).find(item => item.id === ids.jeans)!.likelyFabrics).toEqual([]);
    expect((await callAs('post', '/api/items/likely-fabrics')).body).toEqual({});
  });
});

describe('product search', () => {
  it('keeps only links the search returned and finds photos', async () => {
    reply = () =>
      searchAnswer(
        [product('https://www.shop.example/p/1'), product(`${PHOTO_SHOP}/shop/2`), product('https://invented.example/p/9')],
        ['https://shop.example/p/1/?utm_source=openai', `${PHOTO_SHOP}/shop/2`],
        [{ type: 'image_result', caption: null, image_url: 'https://cdn.example/1.jpg', source_website_url: 'https://shop.example/p/1', thumbnail_url: '' }]
      );
    const res = await as(request(app).get('/api/products/search?q=boots'));

    expect(res.status).toBe(200);
    expect(res.body.results.map((r: any) => r.imageUrl)).toEqual(['https://cdn.example/1.jpg', `${PHOTO_SHOP}/preview.jpg`]);
    expect(requests[0].path).toBe('/v1/responses');
    expect(requests[0].body).toMatchObject({ model: 'gpt-6-luna', max_tool_calls: 2, tools: [{ type: 'web_search' }] });
  });

  it('offers versions of a piece that have a photo, and passes on what is different', async () => {
    reply = () =>
      searchAnswer(
        [product('https://shop.example/p/1'), product('https://shop.example/p/2')],
        ['https://shop.example/p/1', 'https://shop.example/p/2'],
        [{ type: 'image_result', caption: null, image_url: 'https://cdn.example/1.jpg', source_website_url: 'https://shop.example/p/1', thumbnail_url: '' }]
      );
    const find = (body: object) => as(request(app).post('/api/found-items/shop-versions')).send(body);
    const { status, body } = await find({ description: 'Ganni boots', difference: 'Shorter' });

    expect(status).toBe(200);
    expect(body.versions.map((version: { productUrl: string }) => version.productUrl)).toEqual(['https://shop.example/p/1']);
    expect(requests[0].body.input).toContain('Item: Ganni boots');
    expect(requests[0].body.input).toContain('Shorter');
    expect((await find({})).status).toBe(400);
  });

  it('searches the section that the user shops in, and leans neither way without an answer', async () => {
    reply = () => searchAnswer([], []);
    const searchFor = async (profile: object) => {
      await as(request(app).post('/api/user/profile')).send(profile);
      requests.length = 0;
      await as(request(app).get('/api/products/search?q=boots'));
      await as(request(app).post('/api/found-items/shop-versions')).send({ description: 'Ganni boots' });
      return requests.map(({ body }) => body.instructions);
    };
    const [search, versions] = await searchFor({ shopSection: "Men's" });
    expect(search).toContain("Return men's items");
    expect(versions).toContain("prefer the men's one");
    for (const instructions of await searchFor({ shopSection: null })) {
      expect(instructions).toContain("Do not lean to women's or men's");
    }
  });

  it('does not offer a listing for an item when the AI made up its link', async () => {
    const { findExactListing } = await import('../services/productSearch/webSearch');
    reply = () => searchAnswer([product('https://invented.example/p/9')], ['https://shop.example/p/1']);
    expect(await findExactListing('Item: Everlane Trench')).toBeUndefined();

    reply = () => searchAnswer([product(`${PHOTO_SHOP}/shop/2`)], [`${PHOTO_SHOP}/shop/2`]);
    expect(await findExactListing('Item: Everlane Trench')).toMatchObject({ imageUrl: `${PHOTO_SHOP}/preview.jpg` });
    expect(requests[0].body.input).toBe('Item: Everlane Trench');
  });

  it('does not open a product link that points at an internal address', async () => {
    shopVisits = 0;
    reply = () => searchAnswer([product(`${baseUrl}/shop/2`)], [`${baseUrl}/shop/2`]);
    const [result] = await search.searchProducts('boots');
    expect(result.imageUrl).toBeUndefined();
    expect(shopVisits).toBe(0);
  });

  it('returns an error rather than an empty list when search fails', async () => {
    const res = await as(request(app).get('/api/products/search?q=boots'));
    expect(res.status).toBe(503);
  });

  describe('with SERPAPI_KEY set', () => {
    const realFetch = global.fetch;
    let serpReply: () => Response;

    beforeEach(() => {
      process.env.SERPAPI_KEY = 'serp-key';
      jest.spyOn(global, 'fetch').mockImplementation((input, init) =>
        String(input).startsWith('https://serpapi.com/') ? Promise.resolve(serpReply()) : realFetch(input, init)
      );
    });
    afterEach(() => jest.restoreAllMocks());

    it('uses SerpAPI and does not pay for an OpenAI search', async () => {
      serpReply = () =>
        Response.json({ shopping_results: [{ title: 'Womens Boots', source: 'Shop', link: 'https://shop.example/1', thumbnail: 'https://cdn.example/1.jpg' }] });
      const results = await search.searchProducts('boots');
      expect(results).toEqual([expect.objectContaining({ title: 'Womens Boots', productUrl: 'https://shop.example/1' })]);
      expect(requests).toHaveLength(0);
    });

    it('falls back to OpenAI web search when SerpAPI fails, such as when its quota runs out', async () => {
      serpReply = () => new Response('quota', { status: 429 });
      reply = () => searchAnswer([product(`${PHOTO_SHOP}/shop/2`)], [`${PHOTO_SHOP}/shop/2`]);
      const results = await search.searchProducts('boots');
      expect(results).toHaveLength(1);
      expect(requests[0].path).toBe('/v1/responses');
    });
  });
});
