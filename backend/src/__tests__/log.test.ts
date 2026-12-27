import { AIServiceError } from '../aiClient';
import { log } from '../shared/log';

const { NODE_ENV } = process.env;
const lines: string[] = [];

beforeEach(() => {
  process.env.NODE_ENV = 'production';
  lines.length = 0;
  const keepLine = (line: string) => void lines.push(line);
  jest.spyOn(console, 'info').mockImplementation(keepLine);
  jest.spyOn(console, 'warn').mockImplementation(keepLine);
  jest.spyOn(console, 'error').mockImplementation(keepLine);
});
afterEach(() => {
  process.env.NODE_ENV = NODE_ENV;
  jest.restoreAllMocks();
});

const entries = () => lines.map(line => JSON.parse(line));

it('writes one line of JSON with the level and the details', () => {
  log.info('GET /api/items', { status: 200, ms: 12 });
  log.warn('Slow query', undefined, { ms: 900, sql: 'SELECT *\nFROM items' });

  expect(entries()).toEqual([
    { level: 'info', message: 'GET /api/items', status: 200, ms: 12 },
    { level: 'warn', message: 'Slow query', ms: 900, sql: 'SELECT *\nFROM items' },
  ]);
  expect(lines.join('')).not.toContain('\n');
});

it('says what failed and why, without the rest of what the error holds', () => {
  const refused = Object.assign(new Error('Too many requests'), {
    status: 429,
    headers: { authorization: 'Bearer secret' },
    detail: 'Key (email)=(someone@example.com) already exists.',
  });
  log.error('An AI request failed', new AIServiceError('rate_limited', undefined, refused), { feature: 'quickEntry' });

  const [entry] = entries();
  expect(entry).toMatchObject({
    level: 'error', message: 'An AI request failed', feature: 'quickEntry',
    error: { code: 'rate_limited', cause: { status: 429, stack: expect.stringContaining('Too many requests') } },
  });
  expect(lines[0]).not.toMatch(/secret|someone@example/);
});

it('logs an error once, even when it is passed on', () => {
  const error = new Error('No answer');
  log.error('An AI request failed', error);
  log.error('Failed to generate outfits', error);
  expect(entries().map(({ message }) => message)).toEqual(['An AI request failed']);
});

it('logs a failure that is not an error object', () => {
  log.warn('A search failed', 'timeout');
  expect(entries()).toEqual([{ level: 'warn', message: 'A search failed', error: 'timeout' }]);
});
