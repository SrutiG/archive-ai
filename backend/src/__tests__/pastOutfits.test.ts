import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import { database } from '../database/connection';
import { fakeGenerateImage, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

let auth: TestAuth;
let user: TestUser;

const call = (method: 'get' | 'post' | 'put' | 'delete', url: string, caller = user) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(caller.id)}`);
const listPast = async (caller = user) => (await call('get', '/api/past-outfits', caller)).body;
const allowGrading = async ({ id }: TestUser) => {
  await db.getUserData(id); // Makes the row
  await database.query('UPDATE user_data SET can_grade = TRUE WHERE user_id = $1', [id]);
};
const own = (id: string) => `${user.id}-${id}`;

const addItem = (id: string, category: string) =>
  db.insertItem({ id: own(id), title: id, category, colors: ['navy'], fit: 'slim', createdAt: '2026-01-01' }, user.id);

/** Numbers in the order of the wardrobe, which is not the order that the items were added in. */
async function makeOutfits(prompt: string, ...outfits: string[][]) {
  const wardrobe = await db.getItemsByUser(user.id);
  const numberOf = (id: string) => wardrobe.findIndex(item => item.id === own(id)) + 1;
  queueAIResponse({
    fahrenheit: 60,
    outfits: outfits.map(ids => ({
      items: ids.map(numberOf),
      reason: 'It works.',
      tips: [{ about: [numberOf(ids[0])], tip: 'Tuck it in.' }, { about: [numberOf(ids[0])], tip: 'Roll the sleeves, twice.' }],
    })),
  });
  // The second try, for a set that is not full
  queueAIResponse({ fahrenheit: 60, outfits: [] });
  await call('post', '/api/outfits/generate').send({ prompt }).expect(200);
}

const draw = (...ids: string[]) => call('post', '/api/outfits/picture').send({ itemIds: ids.map(own) }).expect(200);

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  user = await createTestUser('Grader');
  await allowGrading(user);
  process.env.OPENAI_API_KEY = 'fake';
  fakeGenerateImage.mockResolvedValue({ data: [{ b64_json: Buffer.from('a picture').toString('base64') }] });
  await addItem('Tee', 'Tops');
  await addItem('Jeans', 'Bottoms');
  await addItem('Boots', 'Shoes');
});

afterEach(async () => {
  resetFakeAI();
  delete process.env.OPENAI_API_KEY;
  await cleanupTestUser(user.id);
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

it('keeps what an outfit was made with, also what the checks left out', async () => {
  await makeOutfits('Picnic', ['Tee', 'Jeans', 'Boots'], ['Tee', 'Jeans']);

  const [set] = await database.query<Record<string, string>>('SELECT * FROM outfit_sets WHERE user_id = $1', [user.id]);
  expect(set).toMatchObject({ prompt: 'Picnic', fahrenheit: 60, model: expect.any(String) });
  expect(JSON.parse(set.left_out)).toEqual([expect.objectContaining({ itemIds: [own('Tee'), own('Jeans')] })]);
  const [outfit] = await database.query<Record<string, string>>('SELECT * FROM shown_outfits WHERE user_id = $1', [user.id]);
  expect(outfit.set_id).toBe(set.id);
  expect(JSON.parse(outfit.pieces)[0]).toMatchObject({ title: 'Tee', colors: ['navy'], fit: 'slim' });
});

it('lists an outfit with its picture and what the user said about it, also after a piece is gone', async () => {
  await makeOutfits('Picnic', ['Tee', 'Jeans', 'Boots']);
  await draw('Boots', 'Tee', 'Jeans');
  const itemIds = ['Tee', 'Jeans', 'Boots'].map(own);
  await call('post', '/api/outfits/feedback').send({ itemIds, type: 'dislike', feedback: 'too plain' }).expect(201);
  await call('delete', `/api/items/${own('Boots')}`).expect(200);

  expect(await listPast()).toEqual([
    {
      outfitId: expect.any(String),
      itemIds,
      itemTitles: ['Tee', 'Jeans', 'Boots'],
      createdAt: expect.any(String),
      prompt: 'Picnic',
      justification: 'It works.',
      stylingSuggestions: ['Tuck it in.', 'Roll the sleeves, twice.'],
      picture: { id: expect.any(String), imageUrl: expect.any(String) },
      feedback: { type: 'dislike', feedback: 'too plain' },
    },
  ]);
});

it('lists the picture of an outfit that the user put together', async () => {
  await draw('Tee', 'Jeans');

  const [picture] = await listPast();
  expect(picture).toMatchObject({ itemTitles: expect.arrayContaining(['Tee', 'Jeans']), stylingSuggestions: [], picture: {} });
  expect(picture.outfitId).toBeUndefined();
});

it('lets the user grade the hair tip like any other suggestion', async () => {
  const hairTip = 'Low puff: Gather your curls at the nape.';
  await db.insertShownOutfits(user.id, [{ itemIds: [own('Tee')], stylingSuggestions: ['Tuck it in.'], hairTip }]);
  const [{ outfitId, stylingSuggestions }] = await listPast();
  expect(stylingSuggestions).toEqual(['Tuck it in.', hairTip]);

  await call('put', `/api/past-outfits/${outfitId}/grade`).send({ unwantedSuggestions: [hairTip] }).expect(200);
  expect((await listPast())[0].grade.unwantedSuggestions).toEqual([hairTip]);
});

it('keeps the last grade of an outfit', async () => {
  await makeOutfits('Picnic', ['Tee', 'Jeans', 'Boots']);
  const [{ outfitId }] = await listPast();
  const grade = (form: object) => call('put', `/api/past-outfits/${outfitId}/grade`).send(form);

  await grade({ verdict: 'anyone', note: 'Odd' }).expect(200);
  await grade({ verdict: 'wear', fitsRequest: false, unwantedSuggestions: ['Roll the sleeves, twice.', 'Never said'] }).expect(200);

  expect((await listPast())[0].grade).toEqual({
    verdict: 'wear', fitsRequest: false, unwantedSuggestions: ['Roll the sleeves, twice.'],
  });
  expect((await grade({ verdict: 'perhaps' })).status).toBe(400);
});

it('grades a picture by itself, and asks again for a new one', async () => {
  await draw('Tee');
  const [{ picture }] = await listPast();
  const grade = (form: object) => call('put', `/api/past-outfits/pictures/${picture.id}/grade`).send(form);

  expect((await grade({ problems: ['A piece looks wrong'] })).status).toBe(400);
  await grade({ isRight: false, problems: ['A piece looks wrong'] }).expect(200);
  expect((await listPast())[0].picture.grade).toEqual({ isRight: false, problems: ['A piece looks wrong'] });

  await call('post', '/api/outfits/picture').send({ itemIds: [own('Tee')], redraw: true }).expect(200);
  expect((await listPast())[0].picture.grade).toBeUndefined();
});

it("neither shows nor grades someone else's outfits and pictures", async () => {
  await makeOutfits('Picnic', ['Tee', 'Jeans', 'Boots']);
  await draw('Tee', 'Jeans', 'Boots');
  const [{ outfitId, picture }] = await listPast();
  const other = await createTestUser('Stranger');
  await allowGrading(other);

  expect(await listPast(other)).toEqual([]);
  expect((await call('put', `/api/past-outfits/${outfitId}/grade`, other).send({ verdict: 'wear' })).status).toBe(404);
  expect((await call('put', `/api/past-outfits/pictures/${picture.id}/grade`, other).send({ isRight: true })).status).toBe(404);
  await cleanupTestUser(other.id);
});

it('is only for the people it is turned on for', async () => {
  await makeOutfits('Picnic', ['Tee', 'Jeans', 'Boots']);
  await draw('Tee', 'Jeans', 'Boots');
  const [{ outfitId, picture }] = await listPast();
  expect((await call('get', '/api/me')).body.canGrade).toBe(true);
  await database.query('UPDATE user_data SET can_grade = FALSE WHERE user_id = $1', [user.id]);

  expect((await call('get', '/api/me')).body.canGrade).toBe(false);
  expect((await call('get', '/api/past-outfits')).status).toBe(403);
  expect((await call('put', `/api/past-outfits/${outfitId}/grade`).send({ verdict: 'wear' })).status).toBe(403);
  expect((await call('put', `/api/past-outfits/pictures/${picture.id}/grade`).send({ isRight: true })).status).toBe(403);
});
