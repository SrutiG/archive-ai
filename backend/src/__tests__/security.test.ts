import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import * as db from '../database';
import { app, SIGNED_IN_ROUTES } from '../app';
import { getAuthMode, getPublishableKey } from '../auth/authMode';
import { adminPasswordLimiter } from '../security/rateLimits';
import { cleanupTestUser, createTestUser, seedTestData, startTestAuth, type TestAuth, type TestUser } from './helpers';

type Method = 'get' | 'post' | 'put' | 'delete';

let auth: TestAuth;
let alice: TestUser;
let bob: TestUser;
let aliceItems: Array<{ id: string; title: string }>;

const as = (user: TestUser, method: Method, url: string) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(user.id)}`);

beforeAll(async () => {
  auth = await startTestAuth();
  if (db.isPostgresDatabase()) {
    await db.initializeSchema();
  }
  alice = await createTestUser('Alice');
  bob = await createTestUser('Bob');
  aliceItems = (await seedTestData(alice.id)).items;
});

afterAll(async () => {
  await cleanupTestUser(alice.id);
  await cleanupTestUser(bob.id);
  await db.closeDatabase();
  await auth.close();
});

describe('requests without a login', () => {
  const routesIn = (prefix: string, router: any): Array<[Method, string]> =>
    router.stack
      .filter((layer: any) => layer.route)
      .flatMap((layer: any) =>
        Object.keys(layer.route.methods).map(method => [method, `${prefix}${layer.route.path}`])
      );
  const routes = SIGNED_IN_ROUTES.flatMap(([prefix, router]) => routesIn(prefix, router));

  it('knows about every route', () => {
    const mounted = (app as any)._router.stack.filter((layer: any) => layer.name === 'router');
    expect(mounted).toHaveLength(SIGNED_IN_ROUTES.length + 2); // plus sign-in and the admin portal
    expect(routesIn('', (app as any)._router)).toEqual([['get', '/api/health']]);
  });

  it('covers the whole API', () => expect(routes.length).toBeGreaterThan(20));

  it.each(routes)('%s %s returns 401', async (method, route) => {
    const response = await request(app)[method](route.replace(/:\w+/g, 'some-id'));
    expect(response.status).toBe(401);
  });

  it('ignores a user id sent in a header or the query', async () => {
    const response = await request(app).get(`/api/items?userId=${alice.id}`).set('x-user-id', alice.id);
    expect(response.status).toBe(401);
  });

  it('no longer lists users, even to signed-in people', async () => {
    expect((await request(app).get('/api/users')).status).toBe(401);
    expect((await as(bob, 'get', '/api/users')).status).toBe(404);
    expect((await as(bob, 'get', `/api/users/${alice.id}`)).status).toBe(404);
  });

  it('keeps the admin portal behind its password', async () => {
    const original = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD = 'correct horse';
    expect((await request(app).get('/api/admin/items')).status).toBe(401);
    expect((await as(bob, 'get', '/api/admin/items')).status).toBe(401);
    if (original === undefined) {
      delete process.env.ADMIN_PASSWORD;
    } else {
      process.env.ADMIN_PASSWORD = original;
    }
  });
});

describe('login tokens', () => {
  const statusFor = async (token: string) =>
    (await request(app).get('/api/me').set('Authorization', `Bearer ${token}`)).status;

  it('accepts a valid token', async () => expect(await statusFor(auth.token(alice.id))).toBe(200));

  it('refuses expired, forged, unsigned, anonymous and malformed tokens', async () => {
    const otherKey = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey;
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const payload = auth.token(alice.id).split('.')[1];

    expect(await statusFor(auth.token(alice.id, { exp: 1 }))).toBe(401);
    expect(await statusFor(auth.token(alice.id, {}, otherKey))).toBe(401);
    expect(await statusFor(`${encode({ alg: 'none', kid: 'test-key' })}.${payload}.`)).toBe(401);
    expect(await statusFor(`${encode({ alg: 'none', kid: 'test-key' })}.${payload}.AAAA`)).toBe(401);
    expect(await statusFor(`${encode({ alg: 'HS256' })}.${payload}.AAAA`)).toBe(401);
    expect(await statusFor(auth.token(alice.id, { role: 'anon' }))).toBe(401);
    expect(await statusFor(auth.token(alice.id, { is_anonymous: true }))).toBe(401);
    expect(await statusFor('garbage')).toBe(401);
  });

  it('creates one user for a new login, even when requests arrive together', async () => {
    const authUserId = crypto.randomUUID();
    const token = auth.token(authUserId, { email: 'carol@example.com', user_metadata: { name: 'Carol' } });
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => request(app).get('/api/me').set('Authorization', `Bearer ${token}`))
    );
    expect(new Set(responses.map(response => response.body.id)).size).toBe(1);
    expect(responses[0].body.name).toBe('Carol');
    await cleanupTestUser(responses[0].body.id);
  });

  it('opens an existing wardrobe once a login is linked to it', async () => {
    const oldUserId = `test-user-${crypto.randomUUID()}`;
    await db.createUser(oldUserId, 'Dana', new Date().toISOString());
    await seedTestData(oldUserId);
    const authUserId = crypto.randomUUID();
    const token = auth.token(authUserId);
    const me = () => request(app).get('/api/me').set('Authorization', `Bearer ${token}`);

    const fresh = (await me()).body;
    await db.linkUserToAuth(oldUserId, authUserId);
    expect((await me()).body.id).toBe(oldUserId);
    await expect(db.linkUserToAuth('missing', authUserId)).rejects.toThrow('No user');
    expect((await me()).body.id).toBe(oldUserId);

    await cleanupTestUser(oldUserId);
    await cleanupTestUser(fresh.id);
  });
});

describe('one user cannot reach another user\'s data', () => {
  it('ignores another user\'s id in the header and query', async () => {
    const response = await as(bob, 'get', `/api/items?userId=${alice.id}`).set('x-user-id', alice.id);
    expect(response.body).toEqual([]);
  });

  it.each(['/api/items', '/api/outfits/saved', '/api/outfits/feedback'])('%s is empty for Bob', async url => {
    expect((await as(bob, 'get', url)).body).toEqual([]);
  });

  it('does not show Alice\'s profile to Bob', async () => {
    expect((await as(alice, 'get', '/api/user/profile')).body.height).toBe(65);
    expect((await as(bob, 'get', '/api/user/profile')).body).toEqual({});
  });

  it('does not let Bob change, delete or use Alice\'s items', async () => {
    const [item] = aliceItems;
    expect((await as(bob, 'put', `/api/items/${item.id}`).send({ title: 'Mine now' })).status).toBe(404);
    expect((await as(bob, 'delete', `/api/items/${item.id}`)).status).toBe(404);
    expect((await as(bob, 'post', '/api/outfits/save').send({ itemIds: [item.id] })).status).toBe(400);
    expect((await db.getItemById(item.id)).title).toBe(item.title);
  });

  it('does not let Bob delete Alice\'s saved outfits', async () => {
    const [outfit] = (await as(alice, 'get', '/api/outfits/saved')).body;
    expect((await as(bob, 'delete', `/api/outfits/saved/${outfit.id}`)).status).toBe(404);
    expect((await as(alice, 'get', '/api/outfits/saved')).body).toHaveLength(1);
  });

  it('does not let Bob delete Alice\'s photo through an item that links to it', async () => {
    const fileName = `${crypto.randomUUID()}.png`;
    const file = path.join(__dirname, '../../uploads', fileName);
    fs.writeFileSync(file, 'photo');
    try {
      for (const imageUrl of [`/uploads/${fileName}`, `https://shop.example/${fileName}`]) {
        const added = await as(bob, 'post', '/api/items/from-product').send({
          product: { title: 'Black wool coat', imageUrl },
          metadata: { category: 'Outerwear' },
        });
        expect(added.status).toBe(201);
        expect((await as(bob, 'delete', `/api/items/${added.body.id}`)).status).toBe(200);
        expect(fs.existsSync(file)).toBe(true);
      }
    } finally {
      fs.unlinkSync(file);
    }
  });
});

describe('rate limits', () => {
  it('limits AI endpoints for each user, across endpoints', async () => {
    process.env.AI_RATE_LIMIT_PER_HOUR = '2';
    try {
      const batch = () => as(alice, 'post', '/api/items/batch').send({ text: '' });
      expect((await batch()).status).toBe(400);
      expect((await batch()).status).toBe(400);
      for (const url of ['/api/items/batch', '/api/outfits/generate', '/api/explore/generate', '/api/products/ingest-url']) {
        expect((await as(alice, 'post', url).send({})).status).toBe(429);
      }
      expect((await as(bob, 'post', '/api/items/batch').send({ text: '' })).status).toBe(400);
      expect((await as(alice, 'get', '/api/items')).status).toBe(200);
    } finally {
      delete process.env.AI_RATE_LIMIT_PER_HOUR;
    }
  });

  it('limits AI generation in the admin portal', async () => {
    process.env.ADMIN_PASSWORD = 'correct horse';
    process.env.ADMIN_AI_RATE_LIMIT_PER_HOUR = '1';
    try {
      const generate = () =>
        request(app).post('/api/admin/outfits/generate').set('x-admin-password', 'correct horse').send({});
      expect((await generate()).status).not.toBe(429);
      expect((await generate()).status).toBe(429);
    } finally {
      delete process.env.ADMIN_PASSWORD;
      delete process.env.ADMIN_AI_RATE_LIMIT_PER_HOUR;
    }
  });

  it('limits product search and adding items', async () => {
    process.env.SEARCH_RATE_LIMIT_PER_HOUR = '1';
    process.env.ITEM_RATE_LIMIT_PER_HOUR = '1';
    try {
      expect((await as(alice, 'get', '/api/products/search')).status).toBe(400);
      expect((await as(alice, 'get', '/api/products/search')).status).toBe(429);
      expect((await as(alice, 'post', '/api/items').send({})).status).toBe(400);
      expect((await as(alice, 'post', '/api/items').send({})).status).toBe(429);
      expect((await as(alice, 'post', '/api/items/from-product').send({})).status).toBe(429);
    } finally {
      delete process.env.SEARCH_RATE_LIMIT_PER_HOUR;
      delete process.env.ITEM_RATE_LIMIT_PER_HOUR;
    }
  });
});

describe('admin password', () => {
  const tryPassword = (password: string) =>
    request(app).get('/api/admin/outfits/pending').set('x-admin-password', password);

  beforeEach(async () => {
    process.env.ADMIN_PASSWORD = 'correct horse';
    await adminPasswordLimiter.resetKey('admin');
  });

  afterEach(async () => {
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_ATTEMPTS;
    await adminPasswordLimiter.resetKey('admin');
  });

  it('locks after too many wrong guesses, even for the right password', async () => {
    process.env.ADMIN_PASSWORD_ATTEMPTS = '3';
    for (let guess = 0; guess < 3; guess++) {
      expect((await tryPassword(`guess ${guess}`)).status).toBe(401);
    }
    expect((await tryPassword('another guess')).status).toBe(429);
    expect((await tryPassword('correct horse')).status).toBe(429);
  });

  it('does not count requests with the right password', async () => {
    process.env.ADMIN_PASSWORD_ATTEMPTS = '2';
    for (let visit = 0; visit < 5; visit++) {
      expect((await tryPassword('correct horse')).status).toBe(200);
    }
  });

  it('is not accepted in the address, where logs would keep it', async () => {
    const response = await request(app).get('/api/admin/items?adminPassword=correct%20horse');
    expect(response.status).toBe(401);
  });
});

describe('very long text', () => {
  const long = 'x'.repeat(2_001);

  it.each([
    ['post', '/api/items', { title: 'Coat', category: 'Outerwear', description: long }, 'description'],
    ['post', '/api/outfits/generate', { prompt: long }, 'prompt'],
    ['post', '/api/outfits/save', { notes: long }, 'notes'],
    ['post', '/api/outfits/feedback', { feedback: long }, 'feedback'],
    ['post', '/api/user/profile', { brands: Array(6).fill(long) }, 'brands'],
  ] as Array<[Method, string, object, string]>)('%s %s refuses it', async (method, url, body, field) => {
    const response = await as(bob, method, url).send(body);
    expect(response.status).toBe(400);
    expect(response.body.error).toContain(`"${field}"`);
  });

  it('refuses it in a form with a photo and in a search', async () => {
    const form = as(bob, 'post', '/api/items').field('title', 'Coat').field('category', 'Outerwear');
    expect((await form.field('description', long)).status).toBe(400);
    expect((await as(bob, 'get', `/api/products/search?q=${long}`)).status).toBe(400);
  });

  it('shortens the text of a shop\'s product instead', async () => {
    const response = await as(bob, 'post', '/api/items/from-product').send({
      product: { title: 'Wool coat', description: long },
      metadata: { category: 'Outerwear' },
    });
    expect(response.status).toBe(201);
    expect(response.body.description).toHaveLength(2_000);
  });
});

describe('add from URL', () => {
  it.each(['http://127.0.0.1/', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/', 'http://10.0.0.1/'])(
    'refuses %s',
    async url => {
      const response = await as(bob, 'post', '/api/products/ingest-url').send({ url });
      expect(response.status).toBe(400);
      expect(response.body.errorType).toBe('blocked_url');
    }
  );
});

describe('sign-in settings', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original, SUPABASE_URL: process.env.SUPABASE_URL, SUPABASE_ANON_KEY: 'sb_publishable_test' };
    delete process.env.AUTH_MODE;
  });

  it('refuses password-free local sign-in on anything that looks deployed', () => {
    delete process.env.DATABASE_URL;
    delete process.env.RENDER;
    process.env.AUTH_MODE = 'local';
    expect(getAuthMode()).toBe('local');
    process.env.RENDER = 'true';
    expect(getAuthMode()).toBe('unconfigured');
    delete process.env.RENDER;
    process.env.DATABASE_URL = 'postgresql://example';
    expect(getAuthMode()).toBe('unconfigured');
    delete process.env.DATABASE_URL;
    process.env.NODE_ENV = 'production';
    expect(getAuthMode()).toBe('unconfigured');
  });

  it('signs in by name only in local mode', async () => {
    const signIn = (name: string) => request(app).post('/api/auth/local').send({ name });
    expect((await signIn('Alice')).status).toBe(404);
    if (db.isPostgresDatabase()) {
      return;
    }
    process.env.AUTH_MODE = 'local';
    const name = `Local ${crypto.randomUUID()}`;
    const { token } = (await signIn(name)).body;
    const me = (value: string) => request(app).get('/api/me').set('Authorization', `Bearer ${value}`);
    const user = (await me(token)).body;
    expect(user.name).toBe(name);
    expect((await me((await signIn(name)).body.token)).body.id).toBe(user.id);

    const forged = Buffer.from(JSON.stringify({ userId: alice.id, exp: Date.now() + 1e6 })).toString('base64url');
    expect((await me(`${forged}.${token.split('.')[1]}`)).status).toBe(401);
    await cleanupTestUser(user.id);
  });

  it('never gives the browser a secret key', async () => {
    const legacySecret = `x.${Buffer.from('{"role":"service_role"}').toString('base64url')}.x`;
    for (const key of ['sb_secret_abc', legacySecret]) {
      process.env.SUPABASE_ANON_KEY = key;
      expect(getPublishableKey()).toBeNull();
      expect((await request(app).get('/api/auth/config')).status).toBe(503);
    }
  });
});
