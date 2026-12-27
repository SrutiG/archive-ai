import { scrapeProductFromUrl } from '../services/productPage';
import { safeFetch } from '../security/urlGuard';

jest.mock('../security/urlGuard', () => ({ ...jest.requireActual('../security/urlGuard'), safeFetch: jest.fn() }));
jest.mock('../security/guardedProxy', () => ({ getGuardedBrowserArgs: async () => [] }));

const mockLaunch = jest.fn();
beforeEach(() => jest.mocked(safeFetch).mockReset());
jest.mock('puppeteer', () => ({ launch: (...args: unknown[]) => mockLaunch(...args) }));

const browserShows = (html: string) =>
  mockLaunch.mockResolvedValue({
    once: () => undefined,
    close: async () => undefined,
    newPage: async () => ({
      setRequestInterception: async () => undefined,
      on: () => undefined,
      off: () => undefined,
      setUserAgent: async () => undefined,
      setViewport: async () => undefined,
      evaluateOnNewDocument: async () => undefined,
      setExtraHTTPHeaders: async () => undefined,
      setDefaultNavigationTimeout: () => undefined,
      goto: async () => undefined,
      waitForSelector: async () => undefined,
      evaluate: async () => html.length,
      content: async () => html,
      isClosed: () => false,
      close: async () => undefined,
    }),
  });

it('tries again after the browser could not start', async () => {
  delete process.env.OPENAI_API_KEY;
  jest.spyOn(console, 'warn').mockImplementation();
  jest.spyOn(global, 'fetch').mockRejectedValue(new Error('No reading service in tests'));
  jest.mocked(safeFetch).mockImplementation(async () => new Response('<div id="app"></div>') as never);

  mockLaunch.mockRejectedValueOnce(new Error('Out of memory'));
  await expect(scrapeProductFromUrl('https://app.example/p/1')).rejects.toThrow();
  jest.restoreAllMocks();

  jest.mocked(safeFetch).mockImplementation(async () => new Response('<div id="app"></div>') as never);
  browserShows('<html><head><meta property="og:title" content="Rendered Knit Dress"></head><body><h1>Rendered Knit Dress</h1></body></html>');
  expect(await scrapeProductFromUrl('https://app.example/p/1')).toMatchObject({ title: 'Rendered Knit Dress' });
}, 15_000);

it('opens a browser for a page that is built by scripts', async () => {
  delete process.env.OPENAI_API_KEY;
  jest.mocked(safeFetch).mockResolvedValue(new Response('<html><body><div id="app"></div></body></html>') as never);
  browserShows(`<html><head><meta property="og:title" content="Rendered Knit Dress"></head>
    <body><h1>Rendered Knit Dress</h1></body></html>`);

  expect(await scrapeProductFromUrl('https://app.example/p/1')).toMatchObject({ title: 'Rendered Knit Dress' });
  expect(safeFetch).toHaveBeenCalledTimes(1);
}, 15_000);
