import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const ana = { id: 'user-1', name: 'Ana', createdAt: '2026-01-01T00:00:00.000Z' };

const auth = {
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  onAuthStateChange: vi.fn(),
};
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Loads fresh modules each time, because the app asks the server how to sign in only once. */
const renderLogin = async (config: object, configStatus = 200) => {
  const fetchMock = vi.fn(async (url: string, _options?: RequestInit) => {
    if (url.endsWith('/api/auth/config')) return json(config, configStatus);
    if (url.endsWith('/api/auth/local')) return json({ token: 'local-token' });
    if (url.endsWith('/api/me')) return json(ana);
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.resetModules();
  const { UserProvider, useUser } = await import('../contexts/UserContext');
  const { default: LoginPage } = await import('../pages/LoginPage');
  const CurrentUser = () => <output data-testid="user">{useUser().currentUser?.name ?? 'nobody'}</output>;
  render(
    <UserProvider>
      <LoginPage />
      <CurrentUser />
    </UserProvider>
  );
  return fetchMock;
};

const supabaseConfig = { mode: 'supabase', supabaseUrl: 'http://supabase.test', publishableKey: 'key' };
const signIn = () => ({ data: { session: { access_token: 'token-1' } }, error: null });
const currentUser = () => screen.getByTestId('user').textContent;

beforeEach(() => {
  localStorage.clear();
  Object.values(auth).forEach(mock => mock.mockReset());
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
});

afterEach(cleanup);

describe('LoginPage with real accounts', () => {
  it('signs in with email and password', async () => {
    await renderLogin(supabaseConfig);
    auth.signInWithPassword.mockImplementation(async () => {
      auth.getSession.mockResolvedValue(signIn());
      return signIn();
    });

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await vi.waitFor(() => expect(currentUser()).toBe('Ana'));
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'secret-pass' });
  });

  it('shows why sign-in failed and stays signed out', async () => {
    await renderLogin(supabaseConfig);
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: new Error('Invalid login credentials') });

    await userEvent.type(await screen.findByLabelText('Email'), 'ana@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByRole('alert')).textContent).toBe('Invalid login credentials');
    expect(currentUser()).toBe('nobody');
  });

  it('creates an account from the trimmed name and asks for email confirmation', async () => {
    await renderLogin(supabaseConfig);
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });

    await userEvent.click(await screen.findByRole('button', { name: 'Create an account' }));
    await userEvent.type(screen.getByLabelText('Name'), '  Ben ');
    await userEvent.type(screen.getByLabelText('Email'), 'ben@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'long-enough');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));

    expect((await screen.findByText(/Check your email/)).getAttribute('role')).toBe('status');
    expect(auth.signUp.mock.calls[0][0]).toMatchObject({ email: 'ben@example.com', options: { data: { name: 'Ben' } } });
    expect(currentUser()).toBe('nobody');
  });

  it('asks for a new password after a reset link', async () => {
    await renderLogin(supabaseConfig);
    await screen.findByLabelText('Email');
    auth.updateUser.mockResolvedValue({ error: null });
    auth.onAuthStateChange.mock.calls[0][0]('PASSWORD_RECOVERY');

    await userEvent.type(await screen.findByLabelText('New password'), 'brand-new-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Save password' }));

    await vi.waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith({ password: 'brand-new-pass' }));
  });

  it('says so when sign-in is not set up', async () => {
    await renderLogin({ error: 'Sign-in is not configured on the server' }, 503);

    expect((await screen.findByRole('alert')).textContent).toContain('Could not connect to sign-in');
  });

  it('forgets the user that older versions remembered', async () => {
    localStorage.setItem('archive_current_user', JSON.stringify(ana));
    await renderLogin(supabaseConfig);
    await screen.findByLabelText('Email');

    expect(localStorage.getItem('archive_current_user')).toBeNull();
    expect(currentUser()).toBe('nobody');
  });
});

describe('LoginPage in local development', () => {
  it('signs in with only a name', async () => {
    const fetchMock = await renderLogin({ mode: 'local' });

    await userEvent.type(await screen.findByLabelText('Name'), ' Ana ');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));

    await vi.waitFor(() => expect(currentUser()).toBe('Ana'));
    const [, options] = fetchMock.mock.calls.find(([url]) => url.endsWith('/api/auth/local'))!;
    expect(JSON.parse(options!.body as string)).toEqual({ name: 'Ana' });
  });
});
