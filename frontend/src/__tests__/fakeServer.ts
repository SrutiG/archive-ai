import { vi } from 'vitest';

type Reply = { status?: number; body: unknown } | Promise<Response>;

const toResponse = (reply: Reply) =>
  reply instanceof Promise ? reply : new Response(JSON.stringify(reply.body), { status: reply.status ?? 200 });

/** Answers fetch calls by "METHOD /path". Change `replies` during a test to change an answer. */
export function stubServer(replies: Record<string, Reply>) {
  const fetchMock = vi.fn(async (url: string, options: RequestInit = {}) => {
    const route = `${options.method ?? 'GET'} ${new URL(url).pathname}`;
    const reply = replies[route];
    return reply ? toResponse(reply) : new Response('{"error":"Not found"}', { status: 404 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export const wardrobeItem = (id: string, title: string, category: string, details = {}) => ({
  id,
  title,
  category,
  imageUrl: '',
  createdAt: '2026-01-01T00:00:00Z',
  ...details,
});

/** jsdom does not download pictures. This says that every one arrived, except those with "gone" in their address. */
export class FakeImage {
  width = 100;
  height = 100;
  onload?: () => void;
  onerror?: () => void;
  set src(url: string) {
    queueMicrotask(() => (url.includes('gone') ? this.onerror?.() : this.onload?.()));
  }
}
