import request from 'supertest';
import sharp from 'sharp';
import { app } from '../app';
import * as db from '../database';
import { safeFetch } from '../security/urlGuard';
import { copyShopPhotos } from '../services/shopPhotoCopies';
import * as storage from '../supabaseStorage';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

jest.mock('../supabaseStorage');
jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
const { deletePrivatePhoto, isManagedImageUrl, isSupabaseConfigured, savePrivatePhoto, signPrivatePhotos } =
  jest.mocked(storage);

const SIGNED = 'https://storage.test/sign/';

let auth: TestAuth;
let user: TestUser;
let photo: Buffer;
let stored: Set<string>;

const call = (method: 'get' | 'post' | 'put' | 'delete', url: string) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(user.id)}`);

const addTee = () =>
  call('post', '/api/items')
    .field('title', 'Tee')
    .field('category', 'Tops')
    .attach('photo', photo, { filename: 'my tee.jpg', contentType: 'image/jpeg' });

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
  photo = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'white' } }).jpeg().toBuffer();
});

beforeEach(async () => {
  user = await createTestUser('PhotoOwner');
  stored = new Set();
  isSupabaseConfigured.mockReturnValue(true);
  isManagedImageUrl.mockImplementation(url => url.startsWith('https://storage.test/'));
  savePrivatePhoto.mockImplementation(async (_photo, fileName) => void stored.add(fileName));
  deletePrivatePhoto.mockImplementation(async fileName => void stored.delete(fileName));
  signPrivatePhotos.mockImplementation(
    async fileNames => new Map(fileNames.filter(name => stored.has(name)).map(name => [name, SIGNED + name]))
  );
});

afterEach(() => cleanupTestUser(user.id));

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

it('answers with a signed link wherever an item is sent, and stores no address', async () => {
  const { body: created } = await addTee();
  const [fileName] = stored;
  const link = SIGNED + fileName;

  expect(created.imageUrl).toBe(link);
  expect((await call('get', '/api/items')).body[0].imageUrl).toBe(link);
  expect((await call('get', '/api/items/by-category')).body.Tops[0].imageUrl).toBe(link);
  expect((await call('put', `/api/items/${created.id}`).send({ title: 'White tee' })).body.imageUrl).toBe(link);
  expect((await db.getItemById(created.id))?.imageUrl).toBe(`private-photo:${fileName}`);
});

it('deletes a replaced photo, and keeps the photo of a deleted item for saved outfits', async () => {
  const { body: item } = await addTee();
  const [first] = stored;

  await call('put', `/api/items/${item.id}`).attach('photo', photo, { filename: 'b.jpg', contentType: 'image/jpeg' });
  expect(stored.size).toBe(1);
  expect(stored).not.toContain(first);

  await call('post', '/api/outfits/save').send({ itemIds: [item.id] });
  await call('delete', `/api/items/${item.id}`);
  const [outfit] = (await call('get', '/api/outfits/saved')).body;
  expect(outfit.deletedItems[0].imageUrl).toBe(SIGNED + [...stored][0]);
});

it('still shows the wardrobe when links cannot be made', async () => {
  await addTee();
  signPrivatePhotos.mockRejectedValue(new Error('storage is down'));

  const { status, body } = await call('get', '/api/items');
  expect(status).toBe(200);
  expect(body).toHaveLength(1);
  expect(body[0].imageUrl).toBeUndefined();
});

it('says so when a photo cannot be saved, and adds no item', async () => {
  savePrivatePhoto.mockRejectedValue(new Error('storage is down'));

  expect((await addTee()).status).toBe(500);
  expect((await call('get', '/api/items')).body).toEqual([]);
});

it.each(['https://storage.test/sign/someone-elses.jpeg', 'private-photo:someone-elses.jpeg'])(
  'does not let an item take over the stored photo %s',
  async imageUrl => {
    const { body } = await call('post', '/api/items/from-product').send({
      product: { title: 'Tee', imageUrl },
      metadata: { category: 'Tops' },
    });
    expect(body.title).toBe('Tee');
    expect(body.imageUrl).toBeUndefined();
  }
);

it('leaves shop photos and photos from before this change as they are', async () => {
  for (const imageUrl of ['https://shop.example/a.jpg', 'https://storage.test/public/old.jpg']) {
    await db.insertItem({ id: imageUrl, title: imageUrl, category: 'Tops', imageUrl, createdAt: '2026-01-01' }, user.id);
  }
  const { body } = await call('get', '/api/items');
  expect(body.map((item: { title: string; imageUrl: string }) => item.imageUrl === item.title)).toEqual([true, true]);
});

describe('a photo from a shop', () => {
  const link = 'https://shop.example/boots.jpg';
  const addBoots = () => call('post', '/api/items').send({ title: 'Boots', category: 'Shoes', imageUrl: link });

  it('is copied, so that it stays when the shop takes it down', async () => {
    jest.mocked(safeFetch).mockResolvedValueOnce(new Response(new Uint8Array(photo)) as never);
    const { body } = await addBoots();
    const [fileName] = stored;
    expect(body.imageUrl).toBe(SIGNED + fileName);
    expect((await db.getItemById(body.id))?.imageUrl).toBe(`private-photo:${fileName}`);
  });

  it('replaces the photo of a saved item', async () => {
    const { body: item } = await addTee();
    const [first] = stored;
    jest.mocked(safeFetch).mockResolvedValueOnce(new Response(new Uint8Array(photo)) as never);
    const { body } = await call('put', `/api/items/${item.id}`).send({ imageUrl: link });
    const [fileName] = stored;
    expect(fileName).not.toBe(first);
    expect(stored.size).toBe(1);
    expect(body.imageUrl).toBe(SIGNED + fileName);
  });

  it('does not replace the photo of a saved item with one from our own storage', async () => {
    const { body: item } = await addTee();
    const { body } = await call('put', `/api/items/${item.id}`).send({ imageUrl: 'https://storage.test/sign/other.jpeg' });
    expect(body.imageUrl).toBe(item.imageUrl);
  });

  it('stays a link when it cannot be copied', async () => {
    jest.mocked(safeFetch).mockResolvedValueOnce(new Response('Not here', { status: 404 }) as never);
    expect((await addBoots()).body.imageUrl).toBe(link);
    expect(stored.size).toBe(0);
  });
  describe('on an item from before photos were copied', () => {
    beforeEach(async () => {
      const item = { id: `${user.id}-boots`, title: 'Boots', category: 'Shoes', imageUrl: link, createdAt: '2026-01-01' };
      await db.insertItem(item, user.id);
    });
    const savedPhoto = async () => (await db.getItemById(`${user.id}-boots`))?.imageUrl;
    // Other test files keep items in the same database, and their photos must not open
    const answerWith = (reply: () => Promise<Response>) =>
      jest.mocked(safeFetch).mockImplementation(async url => (String(url) === link ? reply() : new Response('', { status: 404 })) as never);

    it('is copied later, once', async () => {
      answerWith(async () => new Response(new Uint8Array(photo)));
      await copyShopPhotos();
      const [fileName] = stored;
      expect(await savedPhoto()).toBe(`private-photo:${fileName}`);
      await copyShopPhotos();
      expect(stored.size).toBe(1);
    });

    it('stays a link when the shop refuses', async () => {
      answerWith(async () => new Response('', { status: 403 }));
      await copyShopPhotos();
      expect(await savedPhoto()).toBe(link);
    });

    it('does not replace a photo that the owner changed in the meantime', async () => {
      answerWith(async () => {
        await db.updateItem(`${user.id}-boots`, { imageUrl: 'private-photo:mine.jpeg' });
        return new Response(new Uint8Array(photo));
      });
      await copyShopPhotos();
      expect(await savedPhoto()).toBe('private-photo:mine.jpeg');
      expect(stored.size).toBe(0);
    });
  });
});
