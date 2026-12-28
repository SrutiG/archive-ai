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

const requestPhoto = (path: string) =>
  request(app)
    .get(`/api/stock-photo/${path}`)
    .set('Authorization', `Bearer ${auth.token(user.id)}`);
const getPhoto = async (path: string) => (await requestPhoto(path)).body.url;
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

it('shows a baseball cap as a cap, not as a felt hat', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);

  await getPhoto('Accessories?subcategory=Baseball%20Cap&color=black');
  await waitFor(() => stored.size > 0);

  expect(fakeGenerateImage.mock.calls[0][0].prompt).toContain('one black baseball cap');
});

it('looks in storage once for a picture that is there', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);
  const path = 'Bottoms?subcategory=Jeans&color=blue';

  await getPhoto(path);
  await waitFor(() => stored.size > 0);
  const url = await getPhoto(path);
  findFileUrl.mockClear();

  expect(url).toContain('https://storage.test/examples/');
  expect(await getPhoto(path)).toBe(url);
  expect(findFileUrl).not.toHaveBeenCalled();
});

it('says while a picture is being made, and when it is no longer worth waiting for', async () => {
  let failToMake = (_error: Error) => {};
  fakeGenerateImage.mockReturnValue(new Promise((_resolve, reject) => (failToMake = reject)));
  const older = 'https://storage.test/old/dresses-and-one-pieces-overalls.png';
  const path = 'Dresses?subcategory=Overalls&color=teal';

  expect((await requestPhoto(path)).body).toEqual({ url: older, isBeingMade: true });
  expect((await requestPhoto(path)).body).toEqual({ url: older, isBeingMade: true });

  await waitFor(() => fakeGenerateImage.mock.calls.length > 0);
  failToMake(new Error('No picture today'));
  await new Promise(resolve => setTimeout(resolve, 10));

  expect((await requestPhoto(path)).body).toEqual({ url: older, isBeingMade: false });
});

it('waits for a new picture when the type has no older one', async () => {
  fakeGenerateImage.mockResolvedValue(PICTURE);
  findNewestFileUrl.mockResolvedValue(null);

  expect((await requestPhoto('Accessories?subcategory=Socks&color=mint')).body).toEqual({ url: null, isBeingMade: true });
  await waitFor(() => stored.size > 0);

  expect((await requestPhoto('Castles')).status).toBe(404);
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
