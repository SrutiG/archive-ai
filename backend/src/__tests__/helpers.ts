import crypto from 'crypto';
import http from 'http';
import type { AddressInfo } from 'net';
import * as db from '../database';

export interface TestUser {
  id: string;
  name: string;
  createdAt: string;
}

export interface TestAuth {
  /** A login token as Supabase would issue it. Override claims or the signing key to break it. */
  token: (authUserId: string, claims?: Record<string, unknown>, key?: crypto.KeyObject) => string;
  close: () => Promise<void>;
}

const encode = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Stands in for Supabase's public key endpoint, so tests check real signatures without a project. */
export async function startTestAuth(): Promise<TestAuth> {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const kid = 'test-key';
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid, alg: 'ES256', use: 'sig', key_ops: ['verify'] };

  const server = http.createServer((req, res) => {
    const isKeys = req.url === '/auth/v1/.well-known/jwks.json';
    res.writeHead(isKeys ? 200 : 401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(isKeys ? { keys: [jwk] } : { code: 401, msg: 'invalid token' }));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));

  delete process.env.AUTH_MODE;
  process.env.SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.SUPABASE_ANON_KEY = 'sb_publishable_test';

  return {
    token: (authUserId, claims = {}, key = privateKey) => {
      const now = Math.floor(Date.now() / 1000);
      const payload = { sub: authUserId, role: 'authenticated', aud: 'authenticated', iat: now, exp: now + 3600, ...claims };
      const body = `${encode({ alg: 'ES256', typ: 'JWT', kid })}.${encode(payload)}`;
      const signature = crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' });
      return `${body}.${signature.toString('base64url')}`;
    },
    close: () =>
      new Promise(resolve => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

/**
 * Create a test user, whose login id is the same as their user id
 */
export async function createTestUser(name: string = 'TestUser'): Promise<TestUser> {
  const id = `test-user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const createdAt = new Date().toISOString();
  await db.createUserForAuth(id, id, name, createdAt);
  return { id, name, createdAt };
}

/**
 * Clean up test user and all associated data
 */
export async function cleanupTestUser(userId: string): Promise<void> {
  try {
    // Delete the user - CASCADE will automatically delete all related data
    // (items, outfits, feedback, explore suggestions, profiles, etc.)
    await db.deleteUser(userId);
  } catch (error) {
    console.error(`Error cleaning up test user ${userId}:`, error);
  }
}

/**
 * Seed test data for a user
 */
export async function seedTestData(userId: string) {
  const { v4: uuidv4 } = require('uuid');
  const now = new Date().toISOString();
  
  // Create test items
  const items = [
    {
      id: uuidv4(),
      title: 'Test T-Shirt',
      category: 'Tops',
      description: 'A test t-shirt',
      imageUrl: undefined,
      measurements: undefined,
      createdAt: now,
    },
    {
      id: uuidv4(),
      title: 'Test Jeans',
      category: 'Bottoms',
      description: 'A test pair of jeans',
      imageUrl: undefined,
      measurements: { size: 'M', waist: 32 },
      createdAt: now,
    },
    {
      id: uuidv4(),
      title: 'Test Jacket',
      category: 'Outerwear',
      description: 'A test jacket',
      imageUrl: undefined,
      measurements: undefined,
      createdAt: now,
    },
  ];
  
  for (const item of items) {
    await db.insertItem(item, userId);
  }
  
  // Create test profile
  await db.upsertProfile(userId, {
    height: 65,
    weight: 130,
    heightUnit: 'inches',
    weightUnit: 'lbs',
    stylePreferences: 'Test style preferences',
    brands: ['Test Brand 1', 'Test Brand 2'],
  });
  
  // Create test saved outfit
  const outfitId = uuidv4();
  const referenceItems = items.slice(0, 2);
  await db.insertSavedOutfit(userId, {
    id: outfitId,
    itemIds: referenceItems.map(item => item.id),
    itemTitles: referenceItems.map(item => item.title),
    prompt: 'Test outfit generation',
    notes: 'Test notes',
    createdAt: now,
    styleMetrics: null,
    saved: true,
  });
  
  return { items };
}

