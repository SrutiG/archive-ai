import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost, apiUpload } from '../utils/api';
import { removeUserCookie, setUserCookie } from '../utils/cookies';

const user = { id: 'user-1', name: 'Ana; "A" ñ', createdAt: '2026-01-01T00:00:00.000Z' };
const fetchMock = vi.fn();

beforeEach(() => {
  removeUserCookie();
  localStorage.clear();
  fetchMock.mockReset().mockResolvedValue(new Response('{}'));
  vi.stubGlobal('fetch', fetchMock);
});

describe('api helpers', () => {
  it('identifies the signed-in user from the cookie', async () => {
    setUserCookie(user);

    await apiGet('/api/items');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/items');
    expect(options.method).toBe('GET');
    expect(options.headers['X-User-Id']).toBe('user-1');
  });

  it('falls back to localStorage when there is no cookie', async () => {
    localStorage.setItem('archive_current_user', JSON.stringify({ ...user, id: 'user-2' }));

    await apiGet('/api/items');

    expect(fetchMock.mock.calls[0][1].headers['X-User-Id']).toBe('user-2');
  });

  it('sends no user header when nobody is signed in', async () => {
    await apiGet('/api/items');

    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('X-User-Id');
  });

  it('sends POST bodies as JSON', async () => {
    await apiPost('/api/items/batch', { text: 'red scarf' });

    const options = fetchMock.mock.calls[0][1];
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ text: 'red scarf' });
  });

  it('leaves Content-Type unset on uploads so the browser can add the boundary', async () => {
    const formData = new FormData();

    await apiUpload('/api/items', formData);

    const options = fetchMock.mock.calls[0][1];
    expect(options.body).toBe(formData);
    expect(options.headers).not.toHaveProperty('Content-Type');
  });
});
