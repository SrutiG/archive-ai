import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

let auth: TestAuth;
let user: TestUser;

const createdAt = '2026-01-01T00:00:00Z';
const own = (id: string) => `${user.id}-${id}`;
const post = (url: string, body: object = {}, as = user) =>
  request(app).post(`/api/outfits/feedback${url}`).set('Authorization', `Bearer ${auth.token(as.id)}`).send(body);

const NO_DETAILS = {
  fit: null, warmth: null, sheerness: null, layering: null, comfort: null,
  colors: null, silhouettes: null, formalities: null, seasons: null, occasions: null,
};
const answer = (note: string | null, details = {}, item = 1) => ({ item, note, details: { ...NO_DETAILS, ...details } });

const addItem = (item: Omit<WardrobeItem, 'createdAt'>) => db.insertItem({ ...item, id: own(item.id), createdAt }, user.id);

const rate = async (feedback?: string, type = 'dislike') =>
  (await post('', { itemIds: [own('jacket')], type, feedback })).body.id as string;

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  process.env.OPENAI_API_KEY = 'test';
  user = await createTestUser('Disliker');
  await addItem({
    id: 'jacket', title: 'Nylon jacket', category: 'Outerwear', fit: 'regular', seasons: ['fall', 'spring'], description: 'Cropped. Not for clubs.',
  });
  await addItem({ id: 'jeans', title: 'Blue jeans', category: 'Bottoms' });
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

it('suggests what a dislike says about a piece, and saves nothing', async () => {
  const id = await rate('The jacket is too tight over a blazer');
  queueAIResponse({ updates: [answer(' Too tight to wear over a blazer. ', { fit: 'slim' })] });

  const response = await post(`/${id}/item-updates`);
  expect(response.status).toBe(200);
  expect(response.body).toEqual([
    { itemId: own('jacket'), note: 'Too tight to wear over a blazer.', details: { fit: 'slim' } },
  ]);
  expect(await db.getItemById(own('jacket'))).toMatchObject({ fit: 'regular', description: 'Cropped. Not for clubs.' });

  const [{ messages }] = fakeCreateCompletion.mock.calls[0];
  expect(messages[1].content).toContain('The jacket is too tight over a blazer');
  expect(messages[1].content).toContain('Not for clubs.');
  expect(messages[1].content).not.toContain('Blue jeans');
});

it.each([
  ['what the piece already says', answer('Not for clubs.', { fit: 'regular', seasons: ['spring', 'fall'] })],
  ['a detail that its kind does not have', answer(null, { layering: 'over' })],
  ['a piece that is not in the outfit', answer('Too long.', {}, 2)],
  ['an empty change', answer(' ', { colors: [] })],
])('leaves out %s', async (_what, update) => {
  const id = await rate('Too tight');
  queueAIResponse({ updates: [update] });
  expect((await post(`/${id}/item-updates`)).body).toEqual([]);
});

it.each([
  ['a dislike without a reason', undefined, 'dislike'],
  ['a like', 'So good', 'like'],
])('does not pay to check %s', async (_what, reason, type) => {
  const id = await rate(reason, type);
  expect((await post(`/${id}/item-updates`)).body).toEqual([]);
  expect(fakeCreateCompletion).not.toHaveBeenCalled();
});

it('does not check the dislikes of someone else', async () => {
  const id = await rate('Too tight');
  const other = await createTestUser('Other');
  expect((await post(`/${id}/item-updates`, {}, other)).status).toBe(404);
  await cleanupTestUser(other.id);
  expect(fakeCreateCompletion).not.toHaveBeenCalled();
});

it('says so when the AI is down', async () => {
  const id = await rate('Too tight');
  expect((await post(`/${id}/item-updates`)).status).toBe(503);
});
