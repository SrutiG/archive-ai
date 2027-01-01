import request from 'supertest';
import sharp from 'sharp';
import { Response } from 'undici';
import { app } from '../app';
import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { safeFetch } from '../security/urlGuard';
import * as storage from '../supabaseStorage';
import { fakeEditImage, fakeGenerateImage, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../supabaseStorage');
jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
const { isSupabaseConfigured, savePrivatePhoto, signPrivatePhotos } = jest.mocked(storage);

const PICTURE = { data: [{ b64_json: Buffer.from('a picture').toString('base64') }] };
const SUGGESTIONS = [
  'Layers, from the inside out: Ribbed turtleneck, then Linen shirt, then Corset tank.',
  'Leave the shirt open at the neck.',
  'Push the turtleneck sleeves up.',
];

let auth: TestAuth;
let user: TestUser;
let photo: Buffer;
let pieces: Record<'turtleneck' | 'shirt' | 'corset' | 'skirt' | 'sneakers' | 'boots', string>;
let original: string[];

const call = (method: 'get' | 'post' | 'delete', url: string, caller = user) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(caller.id)}`);
const visualize = (body: object, caller = user) => call('post', '/api/outfits/picture', caller).send(body);
const save = (body: object) => call('post', '/api/outfits/save').send(body);
const without = (...gone: string[]) => original.filter(id => !gone.includes(id));

const addItem = async (title: string, category: string, details: Partial<WardrobeItem> = {}) => {
  const item = { id: `${title}-${user.id}`, title, category, colors: ['black'], description: 'Plain.', createdAt: '2026-01-01', ...details };
  await db.insertItem(item as WardrobeItem, user.id);
  return item.id;
};

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
  photo = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'white' } }).jpeg().toBuffer();
});

beforeEach(async () => {
  user = await createTestUser('ChangeTester');
  process.env.OPENAI_API_KEY = 'fake';
  isSupabaseConfigured.mockReturnValue(true);
  savePrivatePhoto.mockResolvedValue(undefined);
  signPrivatePhotos.mockImplementation(async names => new Map(names.map(name => [name, `https://signed/${name}`])));
  fakeGenerateImage.mockResolvedValue(PICTURE);
  fakeEditImage.mockResolvedValue(PICTURE);
  jest.mocked(safeFetch).mockImplementation(async () => new Response(new Uint8Array(photo)));
  pieces = {
    turtleneck: await addItem('Ribbed turtleneck', 'Tops'),
    shirt: await addItem('Linen shirt', 'Tops'),
    corset: await addItem('Corset tank', 'Tops'),
    skirt: await addItem('Pleated skort', 'Bottoms'),
    sneakers: await addItem('Red sneakers', 'Shoes'),
    boots: await addItem('Wedge boots', 'Shoes', { imageUrl: 'https://shop.example/boots.jpg' }),
  };
  const { turtleneck, shirt, corset, skirt, sneakers } = pieces;
  original = [turtleneck, shirt, corset, skirt, sneakers];
  await db.insertShownOutfits(user.id, [
    {
      itemIds: original,
      justification: 'The corset shapes it.',
      stylingSuggestions: SUGGESTIONS,
      worn: [
        { itemId: corset, how: 'Lace it over the shirt' },
        { itemId: turtleneck, how: 'Wear it back to front' },
      ],
    },
  ]);
});

afterEach(async () => {
  resetFakeAI();
  process.env.OPENAI_API_KEY = '';
  await cleanupTestUser(user.id);
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

describe('the picture of a changed outfit', () => {
  it('changes the picture that exists, and names only what comes off and what goes on', async () => {
    await visualize({ itemIds: original });
    const itemIds = [...without(pieces.shirt, pieces.sneakers), pieces.boots];
    const { status, body } = await visualize({ itemIds, changedFrom: original });

    expect(status).toBe(200);
    expect(body).toMatchObject({ isOutdated: false, drawnFromPhotos: ['Wedge boots'] });
    expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
    const [{ prompt, images }] = fakeEditImage.mock.calls[0];
    expect(images).toHaveLength(2);
    expect(images[0].image_url).toMatch(/^data:image\/webp/);
    const [, takenOff, putOn] = prompt.split(/Take these off|Put these on/);
    expect(takenOff).toContain('- Linen shirt');
    expect(takenOff).toContain('- Red sneakers');
    expect(putOn).toContain('- Wedge boots (Shoes): the item in input image 2.');
  });

  it('is paid for once, also after the changed outfit is saved', async () => {
    await visualize({ itemIds: original });
    const itemIds = without(pieces.shirt);
    const { body: first } = await visualize({ itemIds, changedFrom: original });
    await save({ itemIds, changedFrom: original });

    expect((await visualize({ itemIds })).body).toEqual(first);
    expect(fakeEditImage).toHaveBeenCalledTimes(1);
  });

  it('is drawn from the pieces when the original has no picture, or one that is out of date', async () => {
    await visualize({ itemIds: without(pieces.shirt), changedFrom: original });
    await visualize({ itemIds: original });
    await call('post', '/api/user/profile').send({ height: 62 });
    await visualize({ itemIds: without(pieces.sneakers), changedFrom: original });

    const drawnAnew = [...fakeGenerateImage.mock.calls, ...fakeEditImage.mock.calls].map(([{ prompt }]) => prompt);
    expect(drawnAnew).toHaveLength(3);
    expect(drawnAnew.some(prompt => prompt.startsWith('Edit input image 1'))).toBe(false);
  });

  it("does not start from someone else's outfit", async () => {
    const other = await createTestUser('Stranger');
    const item = { id: `tee-${other.id}`, title: 'Tee', category: 'Tops', createdAt: '2026-01-01' };
    await db.insertItem(item, other.id);
    expect((await visualize({ itemIds: [item.id], changedFrom: original }, other)).status).toBe(400);
    await cleanupTestUser(other.id);
  });
});

describe('saving a changed outfit', () => {
  it('keeps only what the stylist said that still holds', async () => {
    const { status, body } = await save({ itemIds: without(pieces.shirt), changedFrom: original, prompt: 'Concert' });

    expect(status).toBe(201);
    expect(body).toMatchObject({
      prompt: 'Concert',
      justification: 'The corset shapes it.',
      stylingSuggestions: ['Push the turtleneck sleeves up.', 'Layers, from the inside out: Ribbed turtleneck, then Corset tank.'],
      worn: [{ itemId: pieces.turtleneck, how: 'Wear it back to front' }],
    });
  });

  it('leaves the original saved outfit as it is, also when one of its pieces was deleted', async () => {
    await save({ itemIds: original, stylingSuggestions: SUGGESTIONS });
    await call('delete', `/api/items/${pieces.shirt}`);
    await save({ itemIds: without(pieces.shirt), changedFrom: original });

    const { body: outfits } = await call('get', '/api/outfits/saved');
    expect(outfits.map(({ itemIds }: { itemIds: string[] }) => itemIds.length)).toEqual([4, 5]);
    expect(outfits[0].stylingSuggestions).not.toContain('Leave the shirt open at the neck.');
    expect(outfits[1].stylingSuggestions).toEqual(SUGGESTIONS);
  });
});
