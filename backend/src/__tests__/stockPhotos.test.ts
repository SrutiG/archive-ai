import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import * as storage from '../supabaseStorage';
import { fakeGenerateImage, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../supabaseStorage');
const { findFileUrl, findNewestFileUrl, isSupabaseConfigured, uploadBuffer } = jest.mocked(storage);

const PICTURE = { data: [{ b64_json: Buffer.from('a picture').toString('base64') }] };

let auth: TestAuth;
let user: TestUser;
let stored: Set<string>;

const getPhoto = async (path: string) => {
  const response = await request(app)
    .get(`/api/stock-photo/${path}`)
    .set('Authorization', `Bearer ${auth.token(user.id)}`);
  return response.body.url;
};
const waitFor = async (isDone: () => boolean) => {
  for (let tries = 0; !isDone(); tries++) {
    if (tries === 200) throw new Error('The picture was not made in time');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
};

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
  user = await createTestUser('PhotoTester');
});

beforeEach(() => {
  stored = new Set();
  process.env.OPENAI_API_KEY = 'fake';
  isSupabaseConfigured.mockReturnValue(true);
  findFileUrl.mockImplementation(async path => (stored.has(path) ? `https://storage.test/${path}` : null));
  findNewestFileUrl.mockImplementation(async folder => `https://storage.test/old/${folder}.png`);
  uploadBuffer.mockReset();
  uploadBuffer.mockImplementation(async (_picture, path) => {
    stored.add(path);
    return path;
  });
});

afterEach(() => {
  resetFakeAI();
  delete process.env.OPENAI_API_KEY;
  delete process.env.EXAMPLE_PHOTOS_PER_DAY;
});

afterAll(async () => {
  await cleanupTestUser(user.id);
  await db.closeDatabase();
  await auth.close();
});

it('uses the older photo until the one for that type and color is made', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);

  expect(await getPhoto('Tops?subcategory=Sweaters&color=pink')).toBe('https://storage.test/old/tops-sweaters.png');
  await waitFor(() => stored.size > 0);

  expect(await getPhoto('Tops?subcategory=Sweaters&color=pink')).toBe(
    'https://storage.test/examples/fine-knit-crew-neck-sweater/pink.webp'
  );
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(fakeGenerateImage.mock.calls[0][0].prompt).toContain('one pink fine-knit crew-neck sweater');
});

it('makes a picture once when several items need it at the same time', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);

  await Promise.all([
    getPhoto('Tops?subcategory=Tees&color=green'),
    getPhoto('Tops?subcategory=Tees&color=green'),
    getPhoto('Tops?subcategory=T-Shirts&color=green'),
  ]);
  await waitFor(() => stored.size > 0);

  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
});

it('does not pay again right after a failure', async () => {
  await getPhoto('Bags?subcategory=Tote&color=red');
  await waitFor(() => fakeGenerateImage.mock.calls.length > 0);

  expect(await getPhoto('Bags?subcategory=Tote&color=red')).toBe('https://storage.test/old/bags-tote.png');
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(uploadBuffer).not.toHaveBeenCalled();
});

it('never puts text from the request into the prompt, and ignores unknown categories', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);

  await getPhoto('Shoes?subcategory=a%20castle&color=a%20dragon');
  await getPhoto('Castles?color=red');
  await waitFor(() => stored.size > 0);

  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(fakeGenerateImage.mock.calls[0][0].prompt).toContain('one black pair of low-top shoes');
});

it('stops making pictures at the daily limit', async () => {
  process.env.EXAMPLE_PHOTOS_PER_DAY = '1';

  expect(await getPhoto('Outerwear?subcategory=Coat&color=camel')).toBe('https://storage.test/old/outerwear-coat.png');

  expect(fakeGenerateImage).not.toHaveBeenCalled();
});
