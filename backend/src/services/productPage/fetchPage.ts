import { readPageText } from '../../security/pageLimits';
import { safeFetch } from '../../security/urlGuard';
import { isGapShop } from './shops';
import { isEmptyShell } from './pageChecks';
import { log } from '../../shared/log';

const FETCH_TIMEOUT_MS = 10_000;

const MAC_CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const WINDOWS_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36';

/** Shops that refuse one of these often accept another. */
const ATTEMPTS = [
  { userAgent: MAC_CHROME, cacheControl: 'max-age=0' },
  { userAgent: WINDOWS_CHROME, cacheControl: 'max-age=0' },
  { userAgent: MAC_CHROME, cacheControl: 'no-cache' },
];

/**
 * Gets a shop page: directly if possible, then through a reading service. Returns null when the shop
 * refuses both, or shows an empty page that only a visitor's browser could fill in.
 */
export async function fetchPage(url: string): Promise<string | null> {
  const { hostname } = new URL(url);
  const isReadable = (html: string | null) => html !== null && !isEmptyShell(html, hostname);

  const shopPage = await fetchDirectly(url);
  if (isReadable(shopPage)) {
    return shopPage;
  }
  const servicePage = await fetchFromReadingService(url);
  return isReadable(servicePage) ? servicePage : null;
}

/** One quick try, for when the page is a bonus and the user is waiting. */
export const fetchPageOnce = (url: string, timeoutMs: number): Promise<string | null> =>
  fetchOnce(url, { ...ATTEMPTS[0], timeoutMs });

async function fetchDirectly(url: string): Promise<string | null> {
  for (const attempt of ATTEMPTS) {
    const html = await fetchOnce(url, attempt);
    if (html) return html;
  }
  return null;
}

async function fetchOnce(
  url: string,
  { userAgent, cacheControl, timeoutMs = FETCH_TIMEOUT_MS }: (typeof ATTEMPTS)[number] & { timeoutMs?: number }
): Promise<string | null> {
  // The timeout covers the body too, so a page that trickles in cannot hold the request open
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const response = await safeFetch(url, {
      signal,
      headers: {
        'User-Agent': userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Cache-Control': cacheControl,
        Pragma: 'no-cache',
        'Upgrade-Insecure-Requests': '1',
        Referer: `${new URL(url).origin}/`,
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
      },
    });
    if (!response.ok) {
      log.warn('A shop did not show its page', undefined, { shop: new URL(url).hostname, status: response.status });
      return null;
    }
    return await readPageText(response);
  } catch (error) {
    if (signal.aborted || hasTooManyHeaders(error)) return null;
    throw error;
  }
}

/** Some shops send more headers than Node accepts, to keep readers out. */
function hasTooManyHeaders(error: unknown): boolean {
  const { cause } = error as { cause?: { code?: string } };
  return cause?.code === 'UND_ERR_HEADERS_OVERFLOW';
}

/** r.jina.ai opens a page for us. Only for Gap's shops, which often refuse both of the other ways. */
async function fetchFromReadingService(url: string): Promise<string | null> {
  if (!isGapShop(new URL(url).hostname)) {
    return null;
  }
  try {
    const response = await fetch(`https://r.jina.ai/${url}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) return null;
    const text = await readPageText(response);
    const htmlStart = ['<!DOCTYPE', '<html'].map(tag => text.indexOf(tag)).find(index => index > -1);
    return text.slice(htmlStart ?? 0);
  } catch (error) {
    log.warn('The reading service could not open a shop page', error);
    return null;
  }
}
