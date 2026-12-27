import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
import { insertRows } from '../database/rows';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

let auth: TestAuth;
let user: TestUser;

const call = (method: 'get' | 'post' | 'put' | 'delete', url = '', as = user) =>
  request(app)[method](`/api/style-rules${url}`).set('Authorization', `Bearer ${auth.token(as.id)}`);
const own = (id: string) => `${user.id}-${id}`;

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  user = await createTestUser('RuleMaker');
  for (const id of ['jeans', 'boots']) {
    await db.insertItem({ id: own(id), title: id, category: 'Tops', createdAt: '2026-01-01T00:00:00Z' }, user.id);
  }
});

afterEach(() => cleanupTestUser(user.id));

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

it('adds, changes and deletes a rule', async () => {
  const neverTogether = [[own('jeans')], [own('boots')]];
  const added = (await call('post').send({ text: ' No boots with jeans ', neverTogether })).body;
  expect(added).toMatchObject({ text: 'No boots with jeans', neverTogether });
  expect((await call('get')).body).toEqual([added]);

  const changed = (await call('put', `/${added.id}`).send({ text: 'No heels at family lunches' })).body;
  expect(changed).toEqual({ id: added.id, text: 'No heels at family lunches', createdAt: added.createdAt });
  expect((await call('get')).body).toEqual([changed]);

  expect((await call('delete', `/${added.id}`)).status).toBe(200);
  expect((await call('get')).body).toEqual([]);
});

it.each([
  ['no text', { text: ' ' }],
  ['a very long text', { text: 'x'.repeat(201) }],
  ['items on one side only', { text: 'No boots', neverTogether: [['boots'], []] }],
  ['an item that is not in the wardrobe', { text: 'No boots', neverTogether: [['stolen'], ['stolen']] }],
])('refuses a rule with %s', async (_problem, form) => {
  expect((await call('post').send(form)).status).toBe(400);
  expect((await call('get')).body).toEqual([]);
});

it('keeps rules private to their owner', async () => {
  const { id } = (await call('post').send({ text: 'No boots' })).body;
  const other = await createTestUser('Other');
  expect((await call('get', '', other)).body).toEqual([]);
  expect((await call('put', `/${id}`, other).send({ text: 'Only boots' })).status).toBe(404);
  expect((await call('delete', `/${id}`, other)).status).toBe(404);
  await cleanupTestUser(other.id);
  expect((await call('get')).body).toMatchObject([{ text: 'No boots' }]);
});

describe('suggesting rules', () => {
  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test';
  });
  afterEach(() => {
    resetFakeAI();
    delete process.env.OPENAI_API_KEY;
  });

  const writeNotes = async () => {
    const createdAt = '2026-01-01T00:00:00Z';
    await db.insertFeedback(user.id, {
      id: own('f1'), itemIds: [own('jeans')], itemTitles: ['jeans'], type: 'dislike', feedback: 'Too plain', prompt: 'Picnic', createdAt,
    });
    await db.insertFeedback(user.id, {
      id: own('f2'), itemIds: [own('boots')], itemTitles: ['boots'], type: 'like', createdAt,
    });
    await insertRows('outfit_comparisons', [{
      id: own('c'), user_id: user.id, prompt: 'Office day', created_at: createdAt, choice: 'left', notes: 'B is too bulky',
      left_version: 'stylist', left_outfits: JSON.stringify([[own('jeans')]]),
      right_version: 'other', right_outfits: JSON.stringify([[own('boots')]]),
    }]);
  };

  it('reads the notes and the rules so far, and saves nothing', async () => {
    await writeNotes();
    const saved = (await call('post').send({ text: 'No heels' })).body;
    const [jeans, boots] = ['jeans', 'boots'].map(own);
    const numbers = (await db.getItemsByUser(user.id)).map(item => item.id);
    const numberOf = (id: string) => numbers.indexOf(id) + 1;
    queueAIResponse({
      rules: [
        { text: ' No boots with jeans ', neverWear: [numberOf(jeans)], withItems: [numberOf(boots), 99] },
        { text: 'Nothing bulky at picnics', neverWear: [], withItems: [] },
        { text: 'x'.repeat(201), neverWear: [], withItems: [] },
      ],
    });

    expect((await call('post', '/suggestions')).body).toEqual([
      { text: 'No boots with jeans', neverTogether: [[jeans], [boots]] },
      { text: 'Nothing bulky at picnics' },
    ]);
    const prompt = fakeCreateCompletion.mock.calls[0][0].messages[1].content;
    expect(prompt).toContain('# Their rules\nNo heels');
    expect(prompt).toContain('Disliked: jeans | asked for: Picnic | note: Too plain');
    expect(prompt).toContain('Compared A: jeans | B: boots | asked for: Office day | note: B is too bulky');
    expect(prompt).not.toContain('Liked: boots');
    expect((await call('get')).body).toEqual([saved]);
  });

  it('does not pay for an answer when there are no notes', async () => {
    expect((await call('post', '/suggestions')).body).toEqual([]);
    expect(fakeCreateCompletion).not.toHaveBeenCalled();
  });
});
