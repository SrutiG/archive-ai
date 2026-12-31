import * as db from '../database';
import { openLocalDatabase } from '../database/connection';
import { prepareSchema } from '../database/schema';
import type { ExploreSuggestion, OutfitFeedback, SavedOutfit, WardrobeItem } from '../domain';
import type { StyleMetrics } from '../styleMetricsTypes';
import { cleanupTestUser, createTestUser, type TestUser } from './helpers';

const METRICS = { overallShape: 'balanced', numberOfColors: 2 } as unknown as StyleMetrics;
const EARLIER = '2026-01-01T10:00:00.000Z';
const LATER = '2026-01-02T10:00:00.000Z';

let user: TestUser;
let nextId = 0;

const newId = () => `${user.id}-${(nextId += 1)}`;

const blouse = (changes: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id: newId(),
  title: 'Silk Blouse',
  category: 'Tops',
  subCategory: 'Blouses' as WardrobeItem['subCategory'],
  brand: 'COS',
  description: "Cream, with a 'bow'",
  imageUrl: 'https://photos.example/blouse.jpg',
  colors: ['cream'],
  fabrics: ['silk'],
  pattern: 'solid',
  silhouettes: ['v-neck', 'cropped'],
  silhouette: 'v-neck',
  fit: 'slim',
  formalities: ['smart-casual'],
  styleTags: ['classic'],
  seasons: ['spring', 'summer'],
  occasions: ['work'],
  careNotes: 'Hand wash',
  measurements: { size: 'M', chest: 36.5 },
  createdAt: EARLIER,
  ...changes,
});

const outfit = (changes: Partial<SavedOutfit> = {}): SavedOutfit => ({
  id: newId(),
  itemIds: ['a', 'b'],
  itemTitles: ['Blouse', 'Jeans'],
  prompt: 'Dinner',
  notes: 'With gold earrings',
  styleMetrics: METRICS,
  saved: true,
  createdAt: EARLIER,
  ...changes,
});

const like = (changes: Partial<OutfitFeedback> = {}): OutfitFeedback => ({
  id: newId(),
  itemIds: ['a', 'b'],
  itemTitles: ['Blouse', 'Jeans'],
  type: 'like',
  feedback: 'Great colors',
  prompt: 'Dinner',
  createdAt: EARLIER,
  ...changes,
});

beforeAll(() => db.initializeSchema());

beforeEach(async () => {
  user = await createTestUser('DatabaseTester');
});

afterEach(() => cleanupTestUser(user.id));

afterAll(() => db.closeDatabase());

describe('users', () => {
  it('creates one user for a login, even when asked twice', async () => {
    const again = await db.createUserForAuth('another-id', user.id, 'Other Name', LATER);

    expect(again).toMatchObject({ id: user.id, name: 'DatabaseTester', created_at: user.createdAt });
    expect(await db.getUserById('another-id')).toBeFalsy();
    expect(await db.getUserByAuthId('nobody')).toBeFalsy();
  });

  it('moves a login to another user, and changes nothing if that user does not exist', async () => {
    const existing = newId();
    await db.createUser(existing, 'Existing', EARLIER);

    await expect(db.linkUserToAuth('missing', user.id)).rejects.toThrow('No user with id missing');
    expect(await db.getUserByAuthId(user.id)).toMatchObject({ id: user.id });

    await db.linkUserToAuth(existing, user.id);
    expect(await db.getUserByAuthId(user.id)).toMatchObject({ id: existing });
    expect(await db.getUserById(user.id)).toMatchObject({ auth_user_id: null });
    await db.deleteUser(existing);
  });

  it('counts outfit clicks from zero', async () => {
    expect(await db.getUserData(user.id)).toMatchObject({ outfit_generation_clicks: 0 });

    await db.updateUserData(user.id, 4, 'Thu Jan 01 2026');
    expect(await db.getUserData(user.id)).toMatchObject({
      outfit_generation_clicks: 4,
      last_click_reset_date: 'Thu Jan 01 2026',
    });
  });

  it('deletes everything that belongs to a user', async () => {
    const item = blouse();
    await db.insertItem(item, user.id);
    await db.insertSavedOutfit(user.id, outfit());
    await db.insertFeedback(user.id, like());

    await db.deleteUser(user.id);

    expect(await db.getItemById(item.id)).toBeNull();
    expect(await db.getAllUserOutfits(user.id)).toEqual([]);
    expect(await db.getFeedback(user.id)).toEqual([]);
  });
});

describe('wardrobe items', () => {
  it('returns an item as it was saved', async () => {
    const item = blouse();
    await db.insertItem(item, user.id);

    expect(await db.getItemById(item.id)).toEqual({ ...item, userId: user.id });
    expect(await db.getItemsByUser(user.id)).toEqual([item]);
    expect(await db.getItemById('missing')).toBeNull();
  });

  it('leaves out details that were not given', async () => {
    const item: WardrobeItem = { id: newId(), title: 'Tee', category: 'Tops', createdAt: EARLIER };
    await db.insertItem(item, user.id);

    expect(await db.getItemsByUser(user.id)).toEqual([item]);
  });

  it('lists the newest first', async () => {
    await db.insertItem(blouse({ title: 'Older' }), user.id);
    await db.insertItem(blouse({ title: 'Newer', createdAt: LATER }), user.id);

    const titles = (await db.getItemsByUser(user.id)).map((item: WardrobeItem) => item.title);
    expect(titles).toEqual(['Newer', 'Older']);
  });

  it('changes only the details it is given', async () => {
    const item = blouse();
    await db.insertItem(item, user.id);

    await db.updateItem(item.id, { title: 'Linen Blouse', fabrics: ['linen'], silhouettes: ['collared'] });

    expect(await db.getItemById(item.id)).toEqual({
      ...item,
      userId: user.id,
      title: 'Linen Blouse',
      fabrics: ['linen'],
      silhouettes: ['collared'],
      silhouette: 'collared',
    });
  });

  it('deletes an item', async () => {
    const item = blouse();
    await db.insertItem(item, user.id);
    await db.deleteItem(item.id);

    expect(await db.getItemsByUser(user.id)).toEqual([]);
    expect(await db.getItemById(item.id)).toBeNull();
    expect(await db.getUserIdsWithItems()).not.toContain(user.id);
    expect(await db.getDeletedItems(user.id)).toEqual([item]);
  });
});

describe('profile', () => {
  it('replaces the whole profile on each save', async () => {
    expect(await db.getProfile(user.id)).toBeNull();

    await db.upsertProfile(user.id, { height: 65, waist: 28.5, brands: ['COS'], shoeSize: '8', hairColor: 'brown' });
    await db.upsertProfile(user.id, { height: 66, waist: 28.5, brands: ['COS', 'Arket'], heightUnit: 'inches' });

    expect(await db.getProfile(user.id)).toEqual({
      height: 66,
      waist: 28.5,
      brands: ['COS', 'Arket'],
      heightUnit: 'inches',
    });
  });
});

describe('outfits and feedback', () => {
  it('lists saved outfits apart from the hidden copies that feedback keeps', async () => {
    const saved = outfit();
    const hidden = outfit({ saved: false, createdAt: LATER });
    await db.insertSavedOutfit(user.id, saved);
    await db.insertSavedOutfit(user.id, hidden);

    expect(await db.getSavedOutfits(user.id)).toEqual([saved]);
    expect(await db.getAllUserOutfits(user.id)).toEqual([hidden, saved]);

    await db.updateSavedOutfitSavedFlag(hidden.id, true);
    await db.updateSavedOutfitStyleMetrics(saved.id, null);
    await db.deleteSavedOutfit(hidden.id);
    expect(await db.getSavedOutfits(user.id)).toEqual([{ ...saved, styleMetrics: null }]);
  });

  it('returns feedback with the outfit it is about', async () => {
    const liked = outfit({ saved: false });
    const feedback = like({ outfitId: liked.id });
    await db.insertSavedOutfit(user.id, liked);
    await db.insertFeedback(user.id, feedback);

    const [entry] = await db.getFeedback(user.id);
    expect(entry).toMatchObject({ ...feedback, outfit: liked });

    await db.deleteFeedback(feedback.id);
    expect(await db.getFeedback(user.id)).toEqual([]);
  });

  it('keeps feedback whose outfit is gone', async () => {
    const liked = outfit();
    const feedback = like({ outfitId: liked.id });
    await db.insertSavedOutfit(user.id, liked);
    await db.insertFeedback(user.id, feedback);
    await db.deleteSavedOutfit(liked.id);

    const [entry] = await db.getFeedback(user.id);
    expect(entry).toMatchObject({ id: feedback.id, itemTitles: ['Blouse', 'Jeans'], outfit: null });
    expect(entry.outfitId).toBeUndefined();
  });

  it('attaches an outfit to older feedback', async () => {
    const feedback = like();
    const added = outfit({ saved: false });
    await db.insertFeedback(user.id, feedback);
    await db.insertSavedOutfit(user.id, added);
    await db.updateFeedbackOutfitRefs(feedback.id, added.id, METRICS);

    const [entry] = await db.getFeedback(user.id);
    expect(entry).toMatchObject({ outfitId: added.id, styleMetrics: METRICS });
  });

  it('keeps one feedback summary for each user', async () => {
    const summary = { totalSamples: 2, positiveHighlights: [], negativeHighlights: [] };
    expect(await db.getFeedbackSummary(user.id)).toBeNull();

    await db.upsertFeedbackSummary(user.id, { ...summary, totalSamples: 1 });
    await db.upsertFeedbackSummary(user.id, summary);
    expect(await db.getFeedbackSummary(user.id)).toMatchObject(summary);

    await db.deleteFeedbackSummary(user.id);
    expect(await db.getFeedbackSummary(user.id)).toBeNull();
  });
});

describe('explore', () => {
  it('keeps suggestions and the day they were made', async () => {
    const boots: ExploreSuggestion = {
      id: newId(),
      title: 'Ankle Boots',
      category: 'Shoes',
      description: 'Black boots',
      brand: 'COS',
      link: 'https://shop.example/boots',
      imageUrl: 'https://shop.example/boots.jpg',
      pairsWellWith: ['Blouse', 'Jeans'],
      createdAt: EARLIER,
    };
    await db.insertExploreSuggestion(user.id, boots);
    expect(await db.getExploreSuggestions(user.id)).toEqual([boots]);
    await db.deleteExploreSuggestions(user.id);
    expect(await db.getExploreSuggestions(user.id)).toEqual([]);

    expect(await db.getExploreUpdate(user.id)).toBeNull();
    await db.upsertExploreUpdate(user.id, EARLIER);
    await db.upsertExploreUpdate(user.id, LATER);
    expect(await db.getExploreUpdate(user.id)).toBe(LATER);
  });
});

describe('a database from an older version', () => {
  it('gains the columns it is missing and keeps its data', async () => {
    const old = openLocalDatabase('memory://');
    await old.query('CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL)');
    await old.query(
      'CREATE TABLE saved_outfits (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, item_titles TEXT, created_at TEXT)'
    );
    await old.query("INSERT INTO users VALUES ('u1', 'Local', 'today')");
    await old.query("INSERT INTO saved_outfits VALUES ('o1', 'u1', '[]', 'today')");

    await prepareSchema(old);
    await prepareSchema(old);

    expect(await old.query('SELECT * FROM users')).toEqual([
      { id: 'u1', name: 'Local', created_at: 'today', auth_user_id: null },
    ]);
    expect(await old.query('SELECT id, saved, style_metrics FROM saved_outfits')).toEqual([
      { id: 'o1', saved: false, style_metrics: null },
    ]);
    expect(await old.query('SELECT * FROM wardrobe_items')).toEqual([]);
    expect(await old.query("SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity")).toEqual([]);
    await old.close();
  });

  it('moves overalls that were saved as dresses to the bottoms', async () => {
    const old = openLocalDatabase('memory://');
    await prepareSchema(old);
    await old.query("INSERT INTO users (id, name, created_at) VALUES ('u1', 'Local', 'today')");
    await old.query(`INSERT INTO wardrobe_items (id, user_id, title, category, sub_category, created_at) VALUES
      ('i1', 'u1', 'Denim Overalls', 'Dresses', 'Overalls', 'today'),
      ('i2', 'u1', 'Slip Dress', 'Dresses', 'Dresses', 'today')`);

    await prepareSchema(old);

    expect(await old.query('SELECT id, category FROM wardrobe_items ORDER BY id')).toEqual([
      { id: 'i1', category: 'Bottoms' },
      { id: 'i2', category: 'Dresses' },
    ]);
    await old.close();
  });

  it('gives baseball caps that were saved as hats their own type', async () => {
    const old = openLocalDatabase('memory://');
    await prepareSchema(old);
    await old.query("INSERT INTO users (id, name, created_at) VALUES ('u1', 'Local', 'today')");
    await old.query(`INSERT INTO wardrobe_items (id, user_id, title, category, sub_category, created_at) VALUES
      ('i1', 'u1', 'Women''s Baseball Cap', 'Accessories', 'Hat', 'today'),
      ('i2', 'u1', 'Gray Fedora', 'Accessories', 'Hat', 'today')`);

    await prepareSchema(old);

    expect(await old.query('SELECT id, sub_category FROM wardrobe_items ORDER BY id')).toEqual([
      { id: 'i1', sub_category: 'Baseball Cap' },
      { id: 'i2', sub_category: 'Hat' },
    ]);
    await old.close();
  });

  it('gives earlier pictures an id, and lets an outfit have more than one', async () => {
    const old = openLocalDatabase('memory://');
    await old.query('CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL)');
    await old.query('CREATE TABLE outfit_pictures (user_id TEXT, item_ids TEXT, image_url TEXT, pieces_drawn TEXT, created_at TEXT)');
    await old.query('CREATE UNIQUE INDEX idx_outfit_pictures_outfit ON outfit_pictures(user_id, item_ids)');
    const addPicture = (itemIds: string) =>
      old.query("INSERT INTO outfit_pictures (user_id, item_ids, image_url, pieces_drawn, created_at) VALUES ('u1', $1, 'a.webp', '', 'today')", [itemIds]);
    await addPicture('["a"]');
    await addPicture('["b"]');

    await prepareSchema(old);
    await addPicture('["a"]');

    const ids = (await old.query<{ id: string }>('SELECT id FROM outfit_pictures')).map(({ id }) => id);
    expect(new Set(ids.filter(Boolean)).size).toBe(3);
    await old.close();
  });
});
