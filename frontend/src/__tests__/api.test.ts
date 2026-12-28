import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiGet, apiPost, apiUpload, SESSION_EXPIRED_EVENT } from '../utils/api';
import { getAccessToken } from '../utils/auth';

vi.mock('../utils/auth', () => ({ getAccessToken: vi.fn() }));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.mocked(getAccessToken).mockResolvedValue('token-1');
  fetchMock.mockReset().mockResolvedValue(new Response('{}'));
  vi.stubGlobal('fetch', fetchMock);
});

describe('api helpers', () => {
  it('sends the access token, and no user id', async () => {
    await apiGet('/api/items');

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/items');
    expect(options.method).toBe('GET');
    expect(options.headers.Authorization).toBe('Bearer token-1');
    expect(options.headers).not.toHaveProperty('X-User-Id');
  });

  it('sends no token when nobody is signed in', async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);

    await apiGet('/api/items');

    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('never sends the token to another site', async () => {
    await apiGet('https://elsewhere.example/api/items');

    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('announces when the server refuses the login', async () => {
    const onExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired, { once: true });
    fetchMock.mockResolvedValue(new Response('{}', { status: 401 }));

    await apiGet('/api/items');

    expect(onExpired).toHaveBeenCalledOnce();
  });

  it('sends POST bodies as JSON', async () => {
    await apiPost('/api/found-items/from-text', { text: 'red scarf' });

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
    expect(options.headers.Authorization).toBe('Bearer token-1');
    expect(options.headers).not.toHaveProperty('Content-Type');
  });
});
