import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const SECRET_FILE = path.join(__dirname, '../../data/local-auth-secret');
const LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

let secret: Buffer | null = null;

// Kept on disk so that the dev server can restart without signing everyone out.
function getSecret(): Buffer {
  if (!secret) {
    if (!fs.existsSync(SECRET_FILE)) {
      fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
      fs.writeFileSync(SECRET_FILE, crypto.randomBytes(32), { mode: 0o600 });
    }
    secret = fs.readFileSync(SECRET_FILE);
  }
  return secret;
}

const sign = (payload: string): Buffer =>
  crypto.createHmac('sha256', getSecret()).update(payload).digest();

export function issueLocalToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ userId, exp: now + LIFETIME_MS })).toString('base64url');
  return `${payload}.${sign(payload).toString('base64url')}`;
}

export function verifyLocalToken(token: string, now = Date.now()): string | null {
  const [payload, signature, ...rest] = token.split('.');
  if (!payload || !signature || rest.length > 0) {
    return null;
  }
  const expected = sign(payload);
  const provided = Buffer.from(signature, 'base64url');
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    return null;
  }
  const { userId, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  return typeof userId === 'string' && exp > now ? userId : null;
}
