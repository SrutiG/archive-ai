import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UserProvider, useUser } from '../contexts/UserContext';
import LoginPage from '../pages/LoginPage';
import { getUserCookie, removeUserCookie } from '../utils/cookies';

const ana = { id: 'user-1', name: 'Ana', createdAt: '2026-01-01T00:00:00.000Z' };
const ben = { id: 'user-2', name: 'Ben', createdAt: '2026-01-02T00:00:00.000Z' };
const fetchMock = vi.fn();

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const CurrentUser = () => <output>{useUser().currentUser?.name ?? 'nobody'}</output>;

const renderLogin = () =>
  render(
    <UserProvider>
      <LoginPage />
      <CurrentUser />
    </UserProvider>
  );

beforeEach(() => {
  removeUserCookie();
  localStorage.clear();
  fetchMock.mockReset().mockResolvedValueOnce(json([ana])); // GET /api/users on mount
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(cleanup);

describe('LoginPage', () => {
  it('signs in as an existing user and remembers them', async () => {
    renderLogin();

    await userEvent.click(await screen.findByRole('button', { name: 'Ana' }));

    expect(screen.getByRole('status').textContent).toBe('Ana');
    expect(getUserCookie()).toEqual(ana);
  });

  it('creates a user from the trimmed name and signs them in', async () => {
    renderLogin();
    await screen.findByRole('button', { name: 'Ana' });
    fetchMock.mockResolvedValueOnce(json(ben, 201));

    await userEvent.type(screen.getByPlaceholderText('Enter your name'), '  Ben ');
    await userEvent.click(screen.getByRole('button', { name: 'Create User' }));

    await screen.findByRole('button', { name: 'Ben' });
    const [url, options] = fetchMock.mock.calls[1];
    expect(url).toBe('http://api.test/api/users');
    expect(JSON.parse(options.body)).toEqual({ name: 'Ben' });
    expect(screen.getByRole('status').textContent).toBe('Ben');
  });

  it('shows the server error and stays signed out when creation fails', async () => {
    renderLogin();
    await screen.findByRole('button', { name: 'Ana' });
    fetchMock.mockResolvedValueOnce(json({ error: 'Name is taken' }, 400));

    await userEvent.type(screen.getByPlaceholderText('Enter your name'), 'Ana');
    await userEvent.click(screen.getByRole('button', { name: 'Create User' }));

    await screen.findByText('Name is taken');
    expect(screen.getByRole('status').textContent).toBe('nobody');
  });
});
