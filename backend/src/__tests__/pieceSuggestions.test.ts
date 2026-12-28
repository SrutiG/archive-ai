import request from 'supertest';
import * as db from '../database';
import { app } from '../app';
import type { WardrobeItem } from '../domain';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

type Method = 'get' | 'post' | 'put' | 'delete';

let auth: TestAuth;
let user: TestUser;
let fetchMock: jest.SpyInstance;
let itemCount = 0;
const realFetch = global.fetch;

const call = (method: Method, url: string) =>
  request(app)[method](url).set('Authorization', `Bearer ${auth.token(user.id)}`);
const suggestions = async () => (await call('get', '/api/piece-suggestions')).body;
const kindIds = async () => (await suggestions()).kinds.map((kind: { id: string }) => kind.id);

const own = (title: string, category: string, details: Partial<WardrobeItem> = {}) =>
  db.insertItem({ id: `piece-${Date.now()}-${itemCount++}`, title, category, createdAt: new Date().toISOString(), ...details }, user.id);
const ownBasics = async () => {
  await own('Tee', 'Tops', { colors: ['black'] });
  await own('Jeans', 'Bottoms', { colors: ['black'] });
  await own('Boots', 'Shoes', { colors: ['black'] });
  await own('Coat', 'Outerwear', { colors: ['navy'] });
  await own('Tote', 'Bags', { colors: ['navy'] });
  await own('Ring', 'Jewelry', { colors: ['gold'], subCategory: 'Ring' });
};

/** Answers for Open-Meteo, which knows every city except Nowhere. Each test uses its own city, because forecasts are kept. */
const stubWeather = (feelsLike: number) => {
  fetchMock.mockImplementation(async (address: string, options?: RequestInit) => {
    const url = new URL(address);
    if (url.hostname === 'geocoding-api.open-meteo.com') {
      const name = url.searchParams.get('name');
      return Response.json(name === 'Nowhere' ? {} : { results: [{ name, latitude: 1, longitude: 2 }] });
    }
    if (url.hostname === 'api.open-meteo.com') {
      return Response.json({ daily: { apparent_temperature_mean: [feelsLike, feelsLike, feelsLike] } });
    }
    return realFetch(address, options);
  });
};
const openMeteoCalls = () => fetchMock.mock.calls.map(([url]) => String(url)).filter(url => url.includes('open-meteo'));

beforeAll(async () => {
  auth = await startTestAuth();
  await db.initializeSchema();
});

beforeEach(async () => {
  user = await createTestUser('Suggestions');
  fetchMock = jest.spyOn(global, 'fetch');
});

afterEach(async () => {
  fetchMock.mockRestore();
  await cleanupTestUser(user.id);
});

afterAll(async () => {
  await db.closeDatabase();
  await auth.close();
});

describe('what is missing', () => {
  it('suggests nothing for an empty wardrobe, and the missing basics for a started one', async () => {
    expect(await suggestions()).toEqual({ kinds: [] });
    await own('Tee', 'Tops');
    await own('Clogs', 'Shoes');
    expect((await suggestions()).reason).toBe('basics');
    expect(await kindIds()).toEqual(['bottoms', 'outerwear', 'bags', 'jewelry']);
  });

  it('goes on to smaller pieces, without asking for the weather when there is no city', async () => {
    await ownBasics();
    expect((await suggestions()).reason).toBe('extras');
    expect(await kindIds()).toEqual(['earrings', 'sunglasses', 'belts', 'dresses']);
    expect(openMeteoCalls()).toEqual([]);

    await own('Gold Hoop Earrings', 'Jewelry');
    await own('Old Sunnies', 'Accessories', { subCategory: 'Sunglasses' });
    expect(await kindIds()).toEqual(['belts', 'dresses']);
  });

  it('suggests pieces in the colors and the metal that the user wears most', async () => {
    await ownBasics();
    const { kinds } = await suggestions();
    expect(kinds[0].pieces.map((piece: { label: string }) => piece.label)).toEqual(['Gold hoops', 'Gold studs', 'Silver hoops']);
    expect(kinds[1].pieces[0]).toMatchObject({
      label: 'Black cat-eye',
      item: { title: 'Black Cat-eye Sunglasses', category: 'Accessories', subCategory: 'Sunglasses', colors: ['black'] },
    });
  });
});

describe('the weather', () => {
  const live = (city: string) => call('post', '/api/user/profile').send({ city });

  it('suggests warm pieces in the cold, and sends the weather service only the city', async () => {
    stubWeather(38);
    await ownBasics();
    await own('Gray Wool Beanie', 'Accessories', { subCategory: 'Hat' });
    expect((await live('Coldville')).status).toBe(200);

    const answer = await suggestions();
    expect(answer).toMatchObject({ reason: 'cold', city: 'Coldville' });
    expect(answer.kinds.map((kind: { id: string }) => kind.id)).toEqual(['scarves', 'gloves', 'ear-warmers']);
    expect(answer.kinds[0].pieces.map((piece: { label: string }) => piece.label)).toEqual(['Black wool', 'Black cashmere', 'Navy wool']);
    expect(answer.kinds[0].pieces[0].item).toMatchObject({ title: 'Black Wool Scarf', subCategory: 'Scarf', fabrics: ['wool'], warmth: 'warm' });
    openMeteoCalls().forEach(url => expect(url).not.toContain(user.id));
  });

  it('suggests summer pieces in the heat, and neither when it is mild', async () => {
    stubWeather(85);
    await ownBasics();
    await live('Hotville');
    expect((await suggestions()).reason).toBe('hot');
    stubWeather(62);
    await live('Mildville');
    expect((await suggestions()).reason).toBe('extras');
  });

  it('refuses a city that it cannot find and an address, and keeps the saved city', async () => {
    stubWeather(62);
    await live('Mildville');
    expect((await live('Nowhere')).status).toBe(400);
    const asked = openMeteoCalls().length;
    expect((await live('12 Main Street')).status).toBe(400);
    expect(openMeteoCalls()).toHaveLength(asked);
    expect((await call('get', '/api/user/profile')).body.city).toBe('Mildville');
  });

  it('still saves the city and suggests other pieces when the weather service is down', async () => {
    jest.spyOn(console, 'warn').mockImplementation();
    fetchMock.mockImplementation(async (address: string, options?: RequestInit) => {
      if (address.includes('open-meteo')) throw new Error('down');
      return realFetch(address, options);
    });
    await ownBasics();
    expect((await live('Stormville')).body.city).toBe('Stormville');
    expect((await suggestions()).reason).toBe('extras');
  });
});

describe('answers', () => {
  it('stops asking about what the user does not own, until they undo it', async () => {
    await ownBasics();
    expect((await call('put', '/api/piece-suggestions/not-owned/earrings')).status).toBe(204);
    expect((await call('put', '/api/piece-suggestions/not-owned/earrings')).status).toBe(204);
    expect(await kindIds()).not.toContain('earrings');
    await call('delete', '/api/piece-suggestions/not-owned/earrings');
    expect(await kindIds()).toContain('earrings');
    expect((await call('put', '/api/piece-suggestions/not-owned/spaceships')).status).toBe(404);
  });

  it('hides everything for a month after a dismissal, until the user undoes it', async () => {
    await ownBasics();
    await call('put', '/api/piece-suggestions/dismissal');
    expect(await kindIds()).toEqual([]);
    await call('delete', '/api/piece-suggestions/dismissal');
    expect(await kindIds()).not.toEqual([]);

    await db.setSuggestionsDismissedAt(user.id, new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString());
    expect(await kindIds()).not.toEqual([]);
  });
});

describe('the weather at home', () => {
  const weather = async () => (await call('get', '/api/weather')).body.weather;
  const live = (city: string) => call('post', '/api/user/profile').send({ city });

  it('comes from the city in the profile', async () => {
    stubWeather(43);
    expect(await weather()).toBeNull();
    await live('Weatherton');
    expect(await weather()).toEqual({ city: 'Weatherton', feelsLike: 43 });
  });

  it('is missing, without an error, when it cannot be loaded', async () => {
    stubWeather(43);
    await live('Stormville');
    fetchMock.mockImplementation(async () => Response.json({}, { status: 503 }));
    expect(await weather()).toBeNull();
  });

  it('stays for two days when the service refuses, and is loaded again after three hours', async () => {
    jest.spyOn(console, 'warn').mockImplementation();
    stubWeather(43);
    await live('Keepville');
    await weather();
    const makeOlder = (hours: number) =>
      db.saveCityForecast('keepville', { city: 'Keepville', feelsLike: 43, loadedAt: new Date(Date.now() - hours * 60 * 60 * 1000) });

    stubWeather(50);
    await makeOlder(2);
    expect(await weather()).toMatchObject({ feelsLike: 43 });
    await makeOlder(4);
    expect(await weather()).toMatchObject({ feelsLike: 50 });

    fetchMock.mockImplementation(async () => Response.json({}, { status: 429 }));
    await makeOlder(47);
    expect(await weather()).toEqual({ city: 'Keepville', feelsLike: 43 });
    await makeOlder(49);
    expect(await weather()).toBeNull();
  });
});
