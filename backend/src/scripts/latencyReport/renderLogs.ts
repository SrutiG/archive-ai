import { z } from 'zod';

const RENDER_API = 'https://api.render.com/v1';
const SERVER_NAME = 'archive-ai';
const PAGE_SIZE = '100'; // the most that Render allows
const TIMEOUT_MS = 30_000;
/** Render allows 30 pages of logs a minute, so these waits add up to more than a minute. */
const WAIT_MS = 20_000;
const MAX_WAITS = 4;

const Services = z.array(z.object({
  service: z.object({ id: z.string(), name: z.string(), ownerId: z.string() }),
}));

const LogPage = z.object({
  logs: z.array(z.object({ message: z.string() })),
  hasMore: z.boolean(),
  nextStartTime: z.string(),
  nextEndTime: z.string(),
});

/** Every log line with a time in it, since `start`. Calls `onPage` with the number of lines read so far. */
export async function readServerLogs(start: Date, onPage: (lineCount: number) => void): Promise<string[]> {
  const server = await findServer();
  const lines: string[] = [];
  let startTime = start.toISOString();
  let endTime = new Date().toISOString();

  for (;;) {
    const page = LogPage.parse(await askRender('/logs', {
      ownerId: server.ownerId,
      resource: server.id,
      type: 'app',
      text: '"ms":',
      direction: 'forward',
      limit: PAGE_SIZE,
      startTime,
      endTime,
    }));
    lines.push(...page.logs.map(({ message }) => message));
    onPage(lines.length);
    if (!page.hasMore) return lines;
    startTime = page.nextStartTime;
    endTime = page.nextEndTime;
  }
}

async function findServer() {
  const services = Services.parse(await askRender('/services', { name: SERVER_NAME }));
  const found = services.find(({ service }) => service.name === SERVER_NAME);
  if (!found) {
    throw new Error(`This Render account has no service named ${SERVER_NAME}`);
  }
  return found.service;
}

async function askRender(path: string, query: Record<string, string>, waits = 0): Promise<unknown> {
  const { RENDER_API_KEY } = process.env;
  if (!RENDER_API_KEY) {
    throw new Error('Set RENDER_API_KEY in backend/.env. Create one in Render under Account Settings → API Keys.');
  }
  const response = await fetch(`${RENDER_API}${path}?${new URLSearchParams(query)}`, {
    headers: { Authorization: `Bearer ${RENDER_API_KEY}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 429 && waits < MAX_WAITS) {
    console.error(`Render limits how fast its logs can be read. Trying again in ${WAIT_MS / 1000} seconds.`);
    await new Promise(resolve => setTimeout(resolve, WAIT_MS));
    return askRender(path, query, waits + 1);
  }
  if (!response.ok) {
    // The answer says which permission the key lacks
    throw new Error(`Render answered ${response.status} for ${path}: ${await response.text()}`);
  }
  return response.json();
}
