import { readServerLogs } from '../scripts/latencyReport/renderLogs';
import { writeLatencyReport } from '../scripts/latencyReport/report';

const line = (message: string, details: Record<string, string | number>) =>
  JSON.stringify({ level: 'info', message, ...details });
const request = (message: string, ms: number, status = 200) => line(message, { status, ms });

describe('the latency report', () => {
  it('gives the typical, slow and slowest time of each kind of request, slowest first', () => {
    const quick = Array.from({ length: 20 }, (_, index) => request('GET /api/items', (index + 1) * 100));
    const report = writeLatencyReport([...quick, request('POST /api/outfits/picture', 15000)]);
    expect(report).toContain(
      '| POST /api/outfits/picture | 1 | 15.0 | 15.0 | 15.0 |\n| GET /api/items | 20 | 1.0 | 1.9 | 2.0 |'
    );
  });

  it('counts requests for different records together', () => {
    const report = writeLatencyReport([
      request('DELETE /api/items/7c1abc13-61e9-4a95-abb9-1e3fd5d1f043', 400),
      request('DELETE /api/items/ccb17af7-c927-4625-81b2-a7b1a52320c9', 600),
    ]);
    expect(report).toContain('| DELETE /api/items/:id | 2 | 0.4 | 0.6 | 0.6 |');
  });

  it('counts failures, but not refused requests or addresses outside the app', () => {
    const report = writeLatencyReport([
      request('POST /api/outfits/generate', 60000, 500),
      request('POST /api/outfits/generate', 2, 429),
      request('GET /wp-admin', 3),
    ]);
    expect(report).toContain('| POST /api/outfits/generate | 1 | 60.0 |');
    expect(report).not.toContain('wp-admin');
  });

  it('lists AI features and web searches, and skips lines without a time', () => {
    const report = writeLatencyReport([
      'at process.processTicksAndRejections',
      line('Server running', {}),
      line('Slow query', { ms: 2000, sql: 'SELECT 1' }),
      line('AI request', { feature: 'outfitStylist', ms: 9000 }),
      line('An AI request failed', { feature: 'outfitStylist', ms: 45000 }),
      line('Web search', { name: 'listing', ms: 5000 }),
    ]);
    expect(report).toContain('| outfitStylist | 2 | 9.0 | 45.0 | 45.0 |\n| listing | 1 | 5.0 | 5.0 | 5.0 |');
    expect(report).toContain('None in this period.');
    expect(report).not.toContain('Slow query');
  });
});

describe('reading the logs from Render', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  const answer = (body: unknown, status = 200) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  const service = { id: 'srv-1', name: 'archive-ai', ownerId: 'tea-1' };

  beforeEach(() => {
    fetchMock.mockReset();
    process.env.RENDER_API_KEY = 'test-key';
  });
  afterAll(() => {
    fetchMock.mockRestore();
    delete process.env.RENDER_API_KEY;
  });

  it('finds the server and reads every page', async () => {
    answer([{ service: { ...service, id: 'srv-2', name: 'archive-ai-site' } }, { service }]);
    answer({ logs: [{ message: 'first' }], hasMore: true, nextStartTime: '2026-01-02T00:00:00Z', nextEndTime: '2026-01-03T00:00:00Z' });
    answer({ logs: [{ message: 'second' }], hasMore: false, nextStartTime: '', nextEndTime: '' });

    const onPage = jest.fn();
    expect(await readServerLogs(new Date('2026-01-01T00:00:00Z'), onPage)).toEqual(['first', 'second']);
    expect(onPage.mock.calls).toEqual([[1], [2]]);
    const [, firstPage, secondPage] = fetchMock.mock.calls.map(([url]) => new URL(String(url)).searchParams);
    expect(firstPage.get('resource')).toBe('srv-1');
    expect(firstPage.get('startTime')).toBe('2026-01-01T00:00:00.000Z');
    expect(secondPage.get('startTime')).toBe('2026-01-02T00:00:00Z');
  });

  describe('when Render says to slow down', () => {
    beforeEach(() => {
      jest.useFakeTimers();
      jest.spyOn(console, 'error').mockImplementation();
    });
    afterEach(() => {
      jest.useRealTimers();
      jest.mocked(console.error).mockRestore();
    });

    it('waits and carries on', async () => {
      answer([{ service }]);
      answer({}, 429);
      answer({ logs: [{ message: 'first' }], hasMore: false, nextStartTime: '', nextEndTime: '' });
      const reading = readServerLogs(new Date(), jest.fn());
      await jest.advanceTimersByTimeAsync(20_000);
      expect(await reading).toEqual(['first']);
    });

    it('gives up after more than a minute', async () => {
      answer([{ service }]);
      for (let attempt = 0; attempt < 5; attempt++) answer({}, 429);
      const reading = expect(readServerLogs(new Date(), jest.fn())).rejects.toThrow('Render answered 429 for /logs');
      await jest.advanceTimersByTimeAsync(80_000);
      await reading;
    });
  });

  it('says when Render refuses the key', async () => {
    answer({ message: 'missing scope' }, 403);
    await expect(readServerLogs(new Date(), jest.fn())).rejects.toThrow('Render answered 403 for /services: {"message":"missing scope"}');
  });

  it('says when there is no key', async () => {
    process.env.RENDER_API_KEY = '';
    await expect(readServerLogs(new Date(), jest.fn())).rejects.toThrow('Set RENDER_API_KEY');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
