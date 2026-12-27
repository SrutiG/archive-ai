import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import * as db from '../database';
import { getAuthMode, getPublishableKey } from './authMode';
import { issueLocalToken } from './localTokens';
import { normalizeName } from './requireAuth';
import { log } from '../shared/log';

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/** Public routes that the sign-in page needs before anyone is signed in. */
const authRouter = express.Router();

authRouter.get('/config', (_req, res) => {
  const mode = getAuthMode();
  if (mode === 'local') {
    return res.json({ mode });
  }
  const publishableKey = getPublishableKey();
  if (mode === 'supabase' && publishableKey) {
    return res.json({ mode, supabaseUrl: process.env.SUPABASE_URL, publishableKey });
  }
  res.status(503).json({ error: 'Sign-in is not configured on the server' });
});

// Development only: signs in by name, with no password, from this computer.
authRouter.post('/local', async (req, res) => {
  if (getAuthMode() !== 'local' || !LOOPBACK.has(req.socket.remoteAddress ?? '')) {
    return res.status(404).json({ error: 'Not found' });
  }
  const name = normalizeName(req.body?.name);
  if (!name) {
    return res.status(400).json({ error: 'Please enter a name' });
  }
  try {
    const users = (await db.getAllUsers()) as Array<{ id: string; name: string }>;
    const user =
      users.find(candidate => candidate.name === name) ??
      (await db.createUser(uuidv4(), name, new Date().toISOString()));
    res.json({ token: issueLocalToken(user.id) });
  } catch (error) {
    log.error('Local sign-in failed', error);
    res.status(500).json({ error: 'Failed to sign in' });
  }
});

export default authRouter;
