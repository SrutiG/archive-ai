import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import type { WardrobeItem } from '../domain';
import * as storage from '../supabaseStorage';
import { fakeGenerateImage, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../supabaseStorage');
const { deletePrivatePhoto, isSupabaseConfigured, savePrivatePhoto, signPrivatePhotos } = jest.mocked(storage);

const PICTURE = { data: [{ b64_json: Buffer.from('a picture').toString('base64') }] };

let auth: TestAuth;
let user: TestUser;
let stored: Set<string>;

const call = (method: 'post' | 'put' | 'delete', url: string, caller = user) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(caller.id)}`);
const visualize = (body: object, caller = user) => call('post', '/api/outfits/picture', caller).send(body);
const promptSent = (): string => fakeGenerateImage.mock.calls[0][0].prompt;

const addItem = async (id: string, category: string, details: Partial<WardrobeItem>) => {
  const item = { id: `${id}-${user.id}`, title: id, category, createdAt: '2026-01-01', ...details };
  await db.insertItem(item, user.id);
  return item.id;
};
const addTop = () => addItem('Silk blouse', 'Tops', { colors: ['navy'], fabrics: ['silk'] });
const addSkirt = () => addItem('Pleated skirt', 'Bottoms', { colors: ['gray'], description: 'Short, with a belt.' });

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  user = await createTestUser('PictureTester');
  stored = new Set();
  process.env.OPENAI_API_KEY = 'fake';
  isSupabaseConfigured.mockReturnValue(true);
  savePrivatePhoto.mockImplementation(async (_picture, fileName) => void stored.add(fileName));
  deletePrivatePhoto.mockImplementation(async fileName => void stored.delete(fileName));
  signPrivatePhotos.mockImplementation(
    async fileNames => new Map(fileNames.filter(name => stored.has(name)).map(name => [name, `https://signed/${name}`]))
  );
  fakeGenerateImage.mockResolvedValue(PICTURE);
});

afterEach(async () => {
  resetFakeAI();
  process.env.OPENAI_API_KEY = '';
  delete process.env.OUTFIT_PICTURES_PER_DAY;
  await cleanupTestUser(user.id);
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

it('draws an outfit once, and opens the saved picture after that, whatever the order of the pieces', async () => {
  const [top, skirt] = [await addTop(), await addSkirt()];

  const { status, body: first } = await visualize({ itemIds: [top, skirt] });
  const { body: second } = await visualize({ itemIds: [skirt, top] });

  expect(status).toBe(200);
  expect(first).toEqual({ imageUrl: `https://signed/${[...stored][0]}`, isOutdated: false });
  expect(second).toEqual(first);
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
});

it('pays once when the same outfit is asked for twice at the same time', async () => {
  const itemIds = [await addTop(), await addSkirt()];

  await Promise.all([visualize({ itemIds }), visualize({ itemIds })]);

  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(stored.size).toBe(1);
});

it('describes every piece, and mentions outerwear only when there is some', async () => {
  const itemIds = [await addTop(), await addSkirt()];
  await visualize({ itemIds });

  expect(promptSent()).toContain('- Silk blouse (Tops): navy, silk.');
  expect(promptSent()).toContain('- Pleated skirt (Bottoms): gray. Short, with a belt.');
  expect(promptSent()).toContain('no coat or jacket');

  fakeGenerateImage.mockClear();
  const coat = await addItem('Wool coat', 'Outerwear', { colors: ['black'], fit: 'oversized' });
  await visualize({ itemIds: [...itemIds, coat] });
  expect(promptSent()).toContain('Leave the outerwear open');
});

it('names the pieces that need more details, and pays nothing', async () => {
  const hat = await addItem('Mystery hat', 'Accessories', { colors: ['other'], description: 'A hat.' });
  const belt = await addItem('Plain belt', 'Accessories', { colors: ['black'], fabrics: ['other'] });

  const { status, body } = await visualize({ itemIds: [await addTop(), hat, belt] });

  expect(status).toBe(422);
  expect(body.error).toContain('Mystery hat, Plain belt');
  expect(fakeGenerateImage).not.toHaveBeenCalled();
});

it('keeps the old picture after an item changes, until a new one is asked for', async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  const [oldPicture] = stored;
  await call('put', `/api/items/${itemIds[0]}`).send({ colors: ['red'] });

  expect((await visualize({ itemIds })).body).toEqual({ imageUrl: `https://signed/${oldPicture}`, isOutdated: true });
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);

  const { body } = await visualize({ itemIds, redraw: true });
  expect(body.isOutdated).toBe(false);
  expect(stored.size).toBe(1);
  expect(stored).not.toContain(oldPicture);
});

it('keeps the old picture when a new one cannot be made', async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  fakeGenerateImage.mockRejectedValue(new Error('down'));

  expect((await visualize({ itemIds, redraw: true })).status).toBe(503);
  expect((await visualize({ itemIds })).status).toBe(200);
});

it('deletes the pictures an item appears in with the item, and no others', async () => {
  const [top, skirt] = [await addTop(), await addSkirt()];
  await visualize({ itemIds: [top, skirt] });
  await visualize({ itemIds: [skirt] });

  await call('delete', `/api/items/${top}`);

  expect(stored.size).toBe(1);
  await visualize({ itemIds: [skirt] });
  expect(fakeGenerateImage).toHaveBeenCalledTimes(2);
});

it('stops new pictures at the daily limit, and still opens saved ones', async () => {
  process.env.OUTFIT_PICTURES_PER_DAY = '1';
  const [top, skirt] = [await addTop(), await addSkirt()];
  await visualize({ itemIds: [top] });

  expect((await visualize({ itemIds: [skirt] })).status).toBe(429);
  expect((await visualize({ itemIds: [top] })).status).toBe(200);
});

it("refuses items from someone else's wardrobe, and an empty outfit", async () => {
  const itemIds = [await addTop()];
  await visualize({ itemIds });
  const other = await createTestUser('Stranger');

  expect((await visualize({ itemIds }, other)).status).toBe(400);
  expect((await visualize({})).status).toBe(400);
  await cleanupTestUser(other.id);
});
