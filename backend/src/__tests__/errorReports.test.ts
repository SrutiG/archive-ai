import * as Sentry from '@sentry/node';
import { randomUUID } from 'crypto';
import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';
import { AIServiceError } from '../aiClient';
import { startErrorReports } from '../shared/errorReports';
import { log } from '../shared/log';

const received: string[] = [];
let sentryServer: Server;

beforeAll(async () => {
  sentryServer = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      received.push(Buffer.concat(chunks).toString());
      res.end('{}');
    });
  });
  await new Promise<void>(resolve => sentryServer.listen(0, '127.0.0.1', resolve));
  process.env.SENTRY_DSN = `http://key@127.0.0.1:${(sentryServer.address() as AddressInfo).port}/1`;
  // Sentry warns that it cannot trace requests inside Jest, and we never do
  jest.spyOn(console, 'warn').mockImplementation();
  startErrorReports();
});
afterAll(async () => {
  await Sentry.close();
  sentryServer.close();
});
beforeEach(() => {
  received.length = 0;
  jest.spyOn(console, 'error').mockImplementation();
  jest.spyOn(console, 'warn').mockImplementation();
});
afterEach(() => jest.restoreAllMocks());

async function sentEvents() {
  await Sentry.flush();
  return received.map(envelope => JSON.parse(envelope.split('\n')[2]));
}

it('sends what failed, why, and the details of the log entry', async () => {
  const token = randomUUID();
  const refused = Object.assign(new Error('Too many requests'), { headers: { authorization: token } });
  log.error('An AI request failed', new AIServiceError('rate_limited', undefined, refused), { feature: 'quickEntry' });

  const [event] = await sentEvents();
  expect(event).toMatchObject({ tags: { app: 'server', failure: 'An AI request failed' }, extra: { feature: 'quickEntry' } });
  expect(event.exception.values.map(({ value }: { value: string }) => value)).toEqual([
    'Too many requests',
    'The AI service is busy. Please try again in a minute.',
  ]);
  expect(received[0]).not.toContain(token);
});

it('leaves out text that a person may have typed', async () => {
  log.error('One', new Error('Unexpected token, "{"notes":"my waist is 30"}" is not valid JSON'));
  log.error('Two', new Error('Could not open https://shop.example/?q=boots for someone@example.com today'));

  const events = await sentEvents();
  // Each report is a request of its own, so they can arrive in either order
  expect(events.map(event => event.exception.values[0].value).sort()).toEqual([
    'Could not open (link) for (email) today',
    'Unexpected token, (hidden)',
  ]);
});

it('sends an error without an error object by its message', async () => {
  log.error('The server has no database');
  expect(await sentEvents()).toMatchObject([{ message: 'The server has no database', level: 'error' }]);
});

it('sends nothing for a warning, or for an error that was logged before', async () => {
  const error = new Error('No answer');
  log.warn('Carried on without a photo', error);
  log.error('Failed to add an item', error);
  expect(await sentEvents()).toEqual([]);
});
