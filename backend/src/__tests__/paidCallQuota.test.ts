import { requestJson, objectSchema, STRING } from '../aiClient';
import * as db from '../database';
import { database } from '../database/connection';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';

const TODAY = '2031-05-01';
const TOMORROW = '2031-05-02';

const ask = () => requestJson('categorization', objectSchema({ category: STRING }), []);

beforeAll(async () => {
  await db.initializeSchema();
  // A database that has run this test before still has the count.
  await database.query('DELETE FROM paid_calls WHERE day IN ($1, $2)', [TODAY, TOMORROW]);
  process.env.OPENAI_API_KEY = 'test-key';
  process.env.PAID_CALLS_PER_DAY = '2';
});

afterAll(async () => {
  resetFakeAI();
  jest.useRealTimers();
  delete process.env.OPENAI_API_KEY;
  delete process.env.PAID_CALLS_PER_DAY;
  await db.closeDatabase();
});

const setDay = (day: string) =>
  jest.useFakeTimers({ now: new Date(`${day}T12:00:00Z`), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });

it('stops paid requests at the daily limit and allows them again the next day', async () => {
  setDay(TODAY);
  // Counting must hold up when requests arrive together.
  const allowed = await Promise.all(Array.from({ length: 5 }, () => db.countPaidCall(TODAY, 1)));
  expect(allowed.filter(Boolean)).toHaveLength(1);

  queueAIResponse({ category: 'Tops' });
  await expect(ask()).resolves.toEqual({ category: 'Tops' });
  await expect(ask()).rejects.toMatchObject({ code: 'daily_limit', httpStatus: 429 });
  expect(fakeCreateCompletion).toHaveBeenCalledTimes(1);

  setDay(TOMORROW);
  queueAIResponse({ category: 'Shoes' });
  await expect(ask()).resolves.toEqual({ category: 'Shoes' });
});
