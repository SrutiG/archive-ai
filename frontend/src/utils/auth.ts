import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const LOCAL_TOKEN_KEY = 'archive_local_token';
const LEGACY_USER_KEY = 'archive_current_user';

type AuthConfig =
  | { mode: 'local' }
  | { mode: 'supabase'; supabaseUrl: string; publishableKey: string };

export type AuthClient = { mode: 'local' } | { mode: 'supabase'; supabase: SupabaseClient };

let clientPromise: Promise<AuthClient> | null = null;

async function createAuthClient(): Promise<AuthClient> {
  const response = await fetch(`${API_BASE_URL}/api/auth/config`);
  const config: AuthConfig & { error?: string } = await response.json();
  if (!response.ok) {
    throw new Error(config.error || 'Could not reach the server');
  }
  return config.mode === 'local'
    ? { mode: 'local' }
    : { mode: 'supabase', supabase: createClient(config.supabaseUrl, config.publishableKey) };
}

/** The server says how people sign in, so the browser needs no auth settings of its own. */
export function getAuthClient(): Promise<AuthClient> {
  clientPromise ??= createAuthClient().catch(error => {
    clientPromise = null; // allow a retry
    throw error;
  });
  return clientPromise;
}

export async function getAccessToken(): Promise<string | null> {
  const client = await getAuthClient();
  if (client.mode === 'local') {
    return localStorage.getItem(LOCAL_TOKEN_KEY);
  }
  const { data } = await client.supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function signInLocally(name: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/auth/local`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || 'Failed to sign in');
  }
  localStorage.setItem(LOCAL_TOKEN_KEY, data.token);
}

export async function signOut(): Promise<void> {
  const client = await getAuthClient();
  if (client.mode === 'local') {
    localStorage.removeItem(LOCAL_TOKEN_KEY);
  } else {
    await client.supabase.auth.signOut({ scope: 'local' });
  }
}

/** Removes the user that older versions of the app remembered. It no longer signs anyone in. */
export function forgetLegacyUser(): void {
  localStorage.removeItem(LEGACY_USER_KEY);
  document.cookie = `${LEGACY_USER_KEY}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}
