import type { NextFunction, Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import { getAuthMode, getSupabaseAuthKey } from './authMode';
import { verifyLocalToken } from './localTokens';
import { log } from '../shared/log';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** The signed-in user's id. Set only by requireAuth. */
      userId?: string;
    }
  }
}

const MAX_NAME_LENGTH = 80;

let authClient: SupabaseClient | null = null;

function getAuthClient(): SupabaseClient {
  authClient ??= createClient(process.env.SUPABASE_URL!, getSupabaseAuthKey()!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  return authClient;
}

export function normalizeName(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, MAX_NAME_LENGTH) : '';
}

function bearerToken(req: Request): string | null {
  const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '');
  return match ? match[1] : null;
}

async function resolveSupabaseUser(token: string): Promise<string | null> {
  // getClaims returns auth errors but throws plain ones for expired or malformed tokens.
  const { data, error } = await getAuthClient()
    .auth.getClaims(token)
    .catch(() => ({ data: null, error: null }));
  // A Supabase outage is not a bad login, and must not sign people out.
  if (error && (error.name === 'AuthRetryableFetchError' || (error.status ?? 0) >= 500)) {
    throw error;
  }
  const claims = data?.claims;
  if (!claims?.sub || claims.role !== 'authenticated' || claims.is_anonymous) {
    return null;
  }

  const existing = await db.getUserByAuthId(claims.sub);
  if (existing) {
    return existing.id;
  }
  const name =
    normalizeName(claims.user_metadata?.name) || normalizeName(claims.email?.split('@')[0]) || 'New user';
  const created = await db.createUserForAuth(uuidv4(), claims.sub, name, new Date().toISOString());
  return created.id;
}

async function resolveLocalUser(token: string): Promise<string | null> {
  const userId = verifyLocalToken(token);
  return userId && (await db.getUserById(userId)) ? userId : null;
}

/** Refuses any request without a valid login, and records whose request it is. */
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Please sign in' });
  }

  const mode = getAuthMode();
  if (mode === 'unconfigured') {
    return res.status(503).json({ error: 'Sign-in is not configured on the server' });
  }

  try {
    const userId = await (mode === 'supabase' ? resolveSupabaseUser(token) : resolveLocalUser(token));
    if (!userId) {
      return res.status(401).json({ error: 'Please sign in again' });
    }
    req.userId = userId;
  } catch (error) {
    log.error('Could not verify a login', error);
    return res.status(503).json({ error: 'Could not check your login. Please try again.' });
  }
  next();
}

export function getUserFromRequest(req: Request): string {
  if (!req.userId) {
    throw new Error('getUserFromRequest was called on a route without requireAuth');
  }
  return req.userId;
}
