import OpenAI from 'openai';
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
const { deletePrivatePhoto, isSupabaseConfigured, savePrivatePhoto, signPrivatePhotos } = jest.mocked(storage);
const openAddress = jest.mocked(safeFetch);

const PICTURE = { data: [{ b64_json: Buffer.from('a picture').toString('base64') }] };

let auth: TestAuth;
let user: TestUser;
let stored: Set<string>;
let photo: Buffer;
let itemIds: string[];

const call = (method: 'get' | 'post' | 'put' | 'delete', url: string, caller = user) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(caller.id)}`);
const addPhoto = (kind: string) =>
  call('post', '/api/user/photos').field('kind', kind).attach('photo', photo, { filename: 'me.jpg', contentType: 'image/jpeg' });
const deletePhotoOf = async (kind: string) => {
  const { photos } = await ownPhotos();
  return call('delete', `/api/user/photos/${photos.find((own: { kind: string }) => own.kind === kind).id}`);
};
const showOn = (visualizeOn: string) => call('post', '/api/user/profile').send({ visualizeOn });
const visualize = async (redraw = false) => (await call('post', '/api/outfits/picture').send({ itemIds, redraw })).body;
const saveOutfit = (hairTip: string) => call('post', '/api/outfits/save').send({ itemIds, stylingSuggestions: [], hairTip });
const ownPhotos = async (caller = user) => (await call('get', '/api/user/photos', caller)).body;

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
  photo = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'white' } }).jpeg().toBuffer();
});

beforeEach(async () => {
  user = await createTestUser('PhotoTester');
  stored = new Set();
  process.env.OPENAI_API_KEY = 'fake';
  isSupabaseConfigured.mockReturnValue(true);
  savePrivatePhoto.mockImplementation(async (_photo, fileName) => void stored.add(fileName));
  deletePrivatePhoto.mockImplementation(async fileName => void stored.delete(fileName));
  signPrivatePhotos.mockImplementation(
    async fileNames => new Map(fileNames.filter(name => stored.has(name)).map(name => [name, `https://signed/${name}`]))
  );
  fakeGenerateImage.mockResolvedValue(PICTURE);
  fakeEditImage.mockResolvedValue(PICTURE);
  openAddress.mockReset();
  openAddress.mockImplementation(async () => new Response(new Uint8Array(photo)));
  itemIds = [`blouse-${user.id}`];
  const blouse: WardrobeItem = { id: itemIds[0], title: 'Silk blouse', category: 'Tops', createdAt: '2026-01-01', colors: ['navy'], fabrics: ['silk'] };
  await db.insertItem(blouse, user.id);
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

it('keeps one full-length photo and up to four of the face, privately', async () => {
  await addPhoto('full-length');
  const [first] = stored;
  await addPhoto('full-length');
  for (let count = 0; count < 4; count++) {
    expect((await addPhoto('face')).status).toBe(201);
  }
  const oneTooMany = await addPhoto('face');
  const other = await createTestUser('Stranger');

  const { photos, pictureCount } = await ownPhotos();

  expect(oneTooMany.status).toBe(400);
  expect(oneTooMany.body.error).toContain('up to 4');
  expect(photos.map(({ kind }: { kind: string }) => kind)).toEqual(['full-length', 'face', 'face', 'face', 'face']);
  expect(photos[0].imageUrl).toMatch(/^https:\/\/signed\//);
  expect(pictureCount).toBe(0);
  expect(stored.size).toBe(5);
  expect(stored).not.toContain(first);
  expect(await ownPhotos(other)).toEqual({ photos: [], pictureCount: 0 });
  expect((await call('delete', `/api/user/photos/${photos[0].id}`, other)).status).toBe(404);
  await cleanupTestUser(other.id);
});

it('refuses other kinds of photos, and a form without a photo', async () => {
  expect((await addPhoto('passport')).status).toBe(400);
  expect((await call('post', '/api/user/photos').field('kind', 'face')).status).toBe(400);
  expect(stored.size).toBe(0);
});

it('draws the outfit on the person once they choose that, with the full-length photo first', async () => {
  await call('post', '/api/user/profile').send({ hairColor: 'Black' });
  await addPhoto('face');
  await addPhoto('full-length');
  await showOn('me');

  expect((await visualize()).isOutdated).toBe(false);

  const [{ prompt, images }] = fakeEditImage.mock.calls[0];
  expect(images).toHaveLength(2);
  expect(prompt).toContain('Input image 1 shows their whole body, and input image 2 shows their face and hair closely.');
  expect(prompt).not.toContain('mannequin');
  expect(prompt).toContain('leave out every tattoo');
  expect(prompt).toContain('- Silk blouse (Tops): navy, silk.');
  expect((await call('get', '/api/outfits/pictures')).body.figure).toBe('me');
});

it('says which images show the face when there are more of them', async () => {
  await addPhoto('full-length');
  await addPhoto('face');
  await addPhoto('face');
  await showOn('me');
  await visualize();

  const [{ prompt, images }] = fakeEditImage.mock.calls[0];
  expect(images).toHaveLength(3);
  expect(prompt).toContain('input images 2 to 3 show the face and hair of the same person closely, from different angles');
});

it('wears the hair the way the tip on the outfit says, without the reason', async () => {
  await call('post', '/api/user/profile').send({ hairColor: 'Black' });
  await saveOutfit('Low puff: Gather it at the nape with a soft tie. It shows your earrings.');
  await visualize();
  await addPhoto('full-length');
  await showOn('me');
  expect((await visualize(true)).isOutdated).toBe(false);

  const prompts = [fakeGenerateImage.mock.calls[0][0].prompt, fakeEditImage.mock.calls[0][0].prompt];
  for (const prompt of prompts) {
    expect(prompt).toContain('Low puff: Gather it at the nape with a soft tie.');
    expect(prompt).not.toContain('It shows your earrings');
    expect(prompt).not.toContain('falls behind the shoulders');
  }
});

it('stays on the mannequin without a full-length photo, or until the person chooses otherwise', async () => {
  await addPhoto('full-length');
  await visualize();
  await deletePhotoOf('full-length');
  await addPhoto('face');
  await showOn('me');
  await visualize(true);

  expect(fakeEditImage).not.toHaveBeenCalled();
  expect(fakeGenerateImage).toHaveBeenCalledTimes(2);
  expect((await call('get', '/api/outfits/pictures')).body.figure).toBe('mannequin');
});

it('sends nothing about the person for the plain mannequin, and keeps its pictures apart', async () => {
  await call('post', '/api/user/profile').send({ height: 62, hairColor: 'Black' });
  await addPhoto('full-length');
  const likeThem = await visualize();
  await showOn('plain-mannequin');
  const plain = await visualize(true);

  const { prompt } = fakeGenerateImage.mock.calls[1][0];
  expect(prompt).toContain('no face or hair');
  expect(prompt).not.toMatch(/5 feet|black hair|the person who will wear this/i);
  expect(plain.isOutdated).toBe(false);
  expect((await call('get', '/api/outfits/pictures')).body.figure).toBe('plain-mannequin');
  await showOn('mannequin');
  expect((await visualize()).imageUrl).toBe(likeThem.imageUrl);
});

it('shows the picture of the chosen figure, or the other one as out of date, and pays for neither', async () => {
  const onMannequin = await visualize();
  await addPhoto('full-length');
  await showOn('me');
  expect(await visualize()).toMatchObject({ imageUrl: onMannequin.imageUrl, isOutdated: true });

  const onMe = await visualize(true);
  expect(onMe.isOutdated).toBe(false);
  expect(onMe.imageUrl).not.toBe(onMannequin.imageUrl);

  await showOn('mannequin');
  expect(await visualize()).toMatchObject({ imageUrl: onMannequin.imageUrl, isOutdated: false });
  expect((await call('get', '/api/outfits/pictures')).body.pictures).toEqual([{ itemIds, imageUrl: onMannequin.imageUrl }]);
  expect(fakeGenerateImage).toHaveBeenCalledTimes(1);
  expect(fakeEditImage).toHaveBeenCalledTimes(1);
});

it('keeps the pictures of the person when a photo goes, until they delete those too', async () => {
  const onMannequin = await visualize();
  await addPhoto('full-length');
  await showOn('me');
  await visualize(true);
  await deletePhotoOf('full-length');
  expect(await ownPhotos()).toEqual({ photos: [], pictureCount: 1 });
  expect(stored.size).toBe(2);

  await call('delete', '/api/user/photos/pictures');

  expect((await ownPhotos()).pictureCount).toBe(0);
  expect([...stored].map(name => `https://signed/${name}`)).toEqual([onMannequin.imageUrl]);
});

it('never draws someone else when a photo of the person cannot be opened', async () => {
  await addPhoto('full-length');
  await showOn('me');
  openAddress.mockImplementation(async () => new Response('gone', { status: 404 }));

  expect((await visualize()).error).toContain("couldn't open your photos");
  expect(fakeEditImage).not.toHaveBeenCalled();
});

it('says so when the AI refuses to draw the outfit', async () => {
  await addPhoto('full-length');
  await showOn('me');
  const refusal = { code: 'moderation_blocked', message: 'Rejected by the safety system' };
  fakeEditImage.mockRejectedValue(new OpenAI.APIError(400, refusal, undefined, new Headers()));

  expect((await visualize()).error).toContain('refused');
});
