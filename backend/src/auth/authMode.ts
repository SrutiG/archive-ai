import { log } from '../shared/log';

export type AuthMode = 'supabase' | 'local' | 'unconfigured';

export function getSupabaseAuthKey(): string | undefined {
  return process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
}

/**
 * Local mode signs people in by name alone, so it has to be asked for and is refused anywhere that
 * looks like a deployment. With nothing configured, every request that needs a login is refused.
 */
export function getAuthMode(): AuthMode {
  if (process.env.AUTH_MODE === 'local') {
    const deployed =
      process.env.NODE_ENV === 'production' || !!process.env.RENDER || !!process.env.DATABASE_URL;
    return deployed ? 'unconfigured' : 'local';
  }
  return process.env.SUPABASE_URL && getSupabaseAuthKey() ? 'supabase' : 'unconfigured';
}

function legacyKeyRole(key: string): string | undefined {
  try {
    return JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role;
  } catch {
    return undefined;
  }
}

/** The key the browser may have. Never returns a secret key, even if one was pasted in its place. */
export function getPublishableKey(): string | null {
  const key = process.env.SUPABASE_ANON_KEY?.trim();
  if (!key) {
    return null;
  }
  const isSecret =
    key === process.env.SUPABASE_SERVICE_ROLE_KEY ||
    key.startsWith('sb_secret_') ||
    legacyKeyRole(key) === 'service_role';
  if (isSecret) {
    log.error('SUPABASE_ANON_KEY holds a secret key. Use the publishable (anon) key.');
    return null;
  }
  return key;
}
