import fs from 'fs';
import type { Browser, HTTPRequest, LaunchOptions, Page } from 'puppeteer';
import { getGuardedBrowserArgs } from '../../security/guardedProxy';
import { MAX_PAGE_BYTES, PageLimitError } from '../../security/pageLimits';
import { isGapShop } from './shops';

const PAGE_TIMEOUT_MS = 45_000;
const NAVIGATION_TIMEOUT_MS = 30_000;
const HEADING_TIMEOUT_MS = 5_000;
/** Shops such as Banana Republic keep filling in the page after it has loaded. */
const SCRIPTS_SETTLE_MS = 3_000;

const RENDER_CACHE_DIR = '/opt/render/project/.render/puppeteer-cache';
const UNNEEDED_RESOURCES = ['image', 'media', 'font', 'stylesheet'];

const BROWSER_ARGS = [
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-dev-shm-usage',
  '--disable-accelerated-2d-canvas',
  '--no-first-run',
  '--no-zygote',
  '--disable-gpu',
  '--disable-web-security',
  '--disable-features=IsolateOrigins,site-per-process',
  '--disable-blink-features=AutomationControlled',
  '--window-size=1920,1080',
];

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const PAGE_HEADERS = {
  'Accept-Language': 'en-US,en;q=0.9',
  'Accept-Encoding': 'gzip, deflate, br',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
  Connection: 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Cache-Control': 'no-cache',
};

/** Starting a browser is slow, so one is kept open for each set of launch options, until it stops. */
const openBrowsers = new Map<string, Promise<Browser>>();

/** Opens the page in a headless browser and returns what its scripts built, or null if that fails. */
export async function readPageInBrowser(url: string): Promise<string | null> {
  try {
    const browser = await getBrowser(await launchOptionsFor(new URL(url).hostname));
    return await readPage(await browser.newPage(), url);
  } catch (error) {
    if (error instanceof PageLimitError) throw error;
    console.warn('Could not read a shop page in the browser:', error);
    return null;
  }
}

async function launchOptionsFor(host: string): Promise<LaunchOptions> {
  const args = [...BROWSER_ARGS, ...(await getGuardedBrowserArgs())];
  if (isGapShop(host)) {
    // Gap's shops misbehave over HTTP/2
    args.push('--disable-http2', '--disable-quic');
  }
  return { headless: true, args, executablePath: findMacBrowser() };
}

/** The browser that comes with Puppeteer can lack system frameworks on a Mac. */
function findMacBrowser(): string | undefined {
  if (process.platform !== 'darwin') {
    return undefined;
  }
  return [
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    process.env.CHROME_PATH,
  ].find(path => path && fs.existsSync(path));
}

function getBrowser(options: LaunchOptions): Promise<Browser> {
  const key = JSON.stringify(options);
  let browser = openBrowsers.get(key);
  if (!browser) {
    browser = launchBrowser(options);
    openBrowsers.set(key, browser);
    const forget = () => openBrowsers.delete(key);
    browser.then(opened => opened.once('disconnected', forget), forget);
  }
  return browser;
}

async function launchBrowser(options: LaunchOptions): Promise<Browser> {
  useRenderCache();
  const puppeteer = await import('puppeteer');
  const browser = await puppeteer.launch(options);
  const close = () => {
    browser.close().catch(error => console.warn('Could not close the browser:', error));
  };
  process.once('exit', close);
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  return browser;
}

/** Only this folder is kept between a build and a run on Render. */
function useRenderCache(): void {
  const isOnRender = process.env.RENDER === 'true' || process.env.RENDER_SERVICE_ID !== undefined;
  if (!isOnRender || process.env.PUPPETEER_CACHE_DIR) {
    return;
  }
  fs.mkdirSync(RENDER_CACHE_DIR, { recursive: true });
  process.env.PUPPETEER_CACHE_DIR = RENDER_CACHE_DIR;
}

async function readPage(page: Page, url: string): Promise<string> {
  // A page that keeps its scripts busy would otherwise hold the calls below open. Closing it ends them.
  const deadline = setTimeout(() => void closePage(page), PAGE_TIMEOUT_MS);
  try {
    await page.setRequestInterception(true);
    page.on('request', skipUnneededResources);
    await page.setUserAgent(USER_AGENT);
    await page.setViewport({ width: 1920, height: 1080 });
    await page.evaluateOnNewDocument(() => {
      // @ts-ignore - navigator exists in the browser
      Object.defineProperty(navigator, 'webdriver', { get: () => false });
    });
    await page.setExtraHTTPHeaders(PAGE_HEADERS);
    page.setDefaultNavigationTimeout(NAVIGATION_TIMEOUT_MS);

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await new Promise(resolve => setTimeout(resolve, SCRIPTS_SETTLE_MS));
    // Some product pages have no heading, so carry on without one
    await page.waitForSelector('h1', { timeout: HEADING_TIMEOUT_MS }).catch(() => undefined);

    // @ts-ignore - document exists in the browser
    const htmlLength = await page.evaluate(() => document.documentElement.outerHTML.length);
    if (htmlLength > MAX_PAGE_BYTES) {
      throw new PageLimitError('This page is too large to read');
    }
    return await page.content();
  } finally {
    clearTimeout(deadline);
    page.off('request', skipUnneededResources);
    await closePage(page);
  }
}

function skipUnneededResources(request: HTTPRequest): void {
  void (UNNEEDED_RESOURCES.includes(request.resourceType()) ? request.abort() : request.continue());
}

async function closePage(page: Page): Promise<void> {
  if (!page.isClosed()) {
    await page.close().catch(() => undefined);
  }
}
