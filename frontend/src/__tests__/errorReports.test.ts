import * as Sentry from '@sentry/browser';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { reportFailure, startErrorReports } from '../utils/errorReports';

const received: string[] = [];

beforeAll(() => {
  vi.stubEnv('VITE_SENTRY_DSN', 'https://key@sentry.example/1');
  vi.stubGlobal('fetch', async (_url: string, { body }: { body: string }) => {
    received.push(body);
    return new Response('{}');
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  window.history.replaceState(null, '', '/wardrobe#access_token=login-token');
  startErrorReports();
});
afterAll(async () => {
  await Sentry.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
beforeEach(() => {
  received.length = 0;
});

async function sentEvents() {
  await Sentry.flush();
  return received
    .map(envelope => envelope.split('\n').map(line => JSON.parse(line)))
    // Sentry also sends counts of what was left out
    .filter(([, { type }]) => type === 'event')
    .map(([, , event]) => event);
}

it('sends what failed and why, without the address of the page', async () => {
  reportFailure('Could not add a product', new Error('The server did not answer'));

  const [event] = await sentEvents();
  expect(event).toMatchObject({ tags: { app: 'website', failure: 'Could not add a product' } });
  expect(event.exception.values[0].value).toBe('The server did not answer');
  expect(event.user).toBeUndefined();
  expect(received[0]).not.toContain('login-token');
});

it('sends nothing for requests that stop because the page closes', async () => {
  window.dispatchEvent(new Event('pagehide'));
  reportFailure('Could not load items', new TypeError('Failed to fetch'));
  expect(await sentEvents()).toEqual([]);

  window.dispatchEvent(new Event('pageshow'));
  reportFailure('Could not load items', new TypeError('Failed to fetch'));
  expect(await sentEvents()).toHaveLength(1);
});

it('sends a crash that nothing caught, without the text a person typed', async () => {
  window.dispatchEvent(new ErrorEvent('error', { error: new SyntaxError('"my waist is 30" is not valid JSON') }));

  const [event] = await sentEvents();
  expect(event.exception.values[0]).toMatchObject({ type: 'SyntaxError', value: '(hidden)' });
});
