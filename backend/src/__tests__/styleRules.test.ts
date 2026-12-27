import request from 'supertest';
import { app } from '../app';
import * as db from '../database';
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
