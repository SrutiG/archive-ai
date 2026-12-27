import request from 'supertest';
import * as db from '../database';
import { app } from '../app';
import type { WardrobeItem } from '../domain';
import { styleOutfits } from '../services/stylist';
import type { StylistRequest } from '../services/stylistPrompt';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import { cleanupTestUser, createTestUser, startTestAuth, type TestAuth, type TestUser } from './helpers';

const item = (id: string, category: string, details: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id,
  title: `Item ${id}`,
  category,
  createdAt: '2026-01-01T00:00:00Z',
  ...details,
});

// Numbered from 1 in the prompt, in this order
const WARDROBE = [
  item('tee', 'Tops'),
  item('blouse', 'Tops', { description: 'Do not pair with\ncollared jackets', warmth: 'lightweight', sheerness: 'sheer' }),
  item('jeans', 'Bottoms'),
  item('skirt', 'Bottoms'),
  item('boots', 'Shoes'),
  item('heels', 'Shoes'),
  item('tote', 'Bags'),
  item('clutch', 'Bags'),
  item('dress', 'Dresses'),
  item('coat', 'Outerwear'),
];
const [TEE, BLOUSE, JEANS, SKIRT, BOOTS, HEELS, TOTE, CLUTCH, DRESS, COAT] = WARDROBE.map((_, index) => index + 1);

const answer = (...outfits: number[][]) => ({
  outfits: outfits.map(items => ({ items, reason: 'It works.', tips: [] })),
});

const style = async (...outfits: number[][]) => styleWith({}, ...outfits);
const styleWith = async (details: Partial<StylistRequest>, ...outfits: number[][]) => {
  queueAIResponse(answer(...outfits));
  const styled = await styleOutfits({
    wardrobe: WARDROBE, selectedItems: [], savedOutfits: [], feedback: [], recentOutfits: [], ...details,
  });
  return styled.map(outfit => outfit.items.map(({ id }) => id));
};
const lastPrompt = (): string => fakeCreateCompletion.mock.calls[0][0].messages[1].content;

beforeEach(() => {
  process.env.OPENAI_API_KEY = 'test';
});

afterEach(() => {
  resetFakeAI();
  delete process.env.OPENAI_API_KEY;
});

beforeAll(() => db.initializeSchema());

describe('checks on the AI\'s outfits', () => {
  it('keeps complete outfits, and counts a dress as top and bottom', async () => {
    expect(await style([TEE, JEANS, BOOTS, TOTE], [DRESS, HEELS])).toEqual([
      ['tee', 'jeans', 'boots', 'tote'],
      ['dress', 'heels'],
    ]);
  });

  it.each([
    ['has no top', [COAT, JEANS, BOOTS]],
    ['has no shoes', [TEE, JEANS]],
    ['has two pairs of shoes', [TEE, JEANS, BOOTS, HEELS]],
    ['has two bags', [TEE, JEANS, BOOTS, TOTE, CLUTCH]],
    ['uses a number that is not in the wardrobe', [TEE, JEANS, BOOTS, 99]],
    ['uses number zero', [0, TEE, JEANS, BOOTS]],
  ])('drops an outfit that %s', async (_problem, outfit) => {
    expect(await style(outfit, [DRESS, HEELS])).toEqual([['dress', 'heels']]);
  });

  it('drops outfits that change only the shoes or were shown lately', async () => {
    const recentOutfits = [['blouse', 'skirt', 'heels']];
    const styled = await styleWith({ recentOutfits }, [TEE, JEANS, BOOTS], [TEE, JEANS, HEELS], [BLOUSE, SKIRT, BOOTS]);
    expect(styled).toEqual([['tee', 'jeans', 'boots']]);
  });

  it('shows a repeat when there is nothing else', async () => {
    expect(await styleWith({ recentOutfits: [['tee', 'jeans', 'boots']] }, [TEE, JEANS, BOOTS])).toHaveLength(1);
  });

  it('drops outfits without the items the user selected', async () => {
    const styled = await styleWith({ selectedItems: [WARDROBE[SKIRT - 1]] }, [TEE, JEANS, BOOTS], [TEE, SKIRT, BOOTS]);
    expect(styled).toEqual([['tee', 'skirt', 'boots']]);
  });

  it('reports a failure when no outfit is usable', async () => {
    await expect(style([TEE])).rejects.toMatchObject({ code: 'bad_response' });
  });
});

describe('what the AI is told', () => {
  it('includes item notes, feedback notes, saved outfits and the request', async () => {
    const createdAt = '2026-01-01T00:00:00Z';
    await styleWith(
      {
        prompt: 'Family lunch',
        stylePreferences: 'Mostly black',
        savedOutfits: [{ id: 's', itemIds: ['tee', 'skirt', 'gone'], itemTitles: [], createdAt, saved: true }],
        feedback: [
          { id: 'f', itemIds: ['tee', 'jeans'], itemTitles: [], type: 'dislike', feedback: 'Too plain', prompt: 'Club', createdAt },
          { id: 'g', itemIds: ['tee'], itemTitles: [], type: 'like', createdAt },
        ],
      },
      [TEE, JEANS, BOOTS]
    );
    const prompt = lastPrompt();
    expect(prompt).toContain('2. Item blouse | Tops | warmth: lightweight | see-through: sheer | notes: Do not pair with collared jackets');
    expect(prompt).toContain('# Outfits they saved\n1, 4\n');
    expect(prompt).toContain('newest first\nDisliked 1, 3 for "Club": Too plain\n\n');
    expect(prompt).toContain('Mostly black');
    expect(prompt).toContain('# Request\nFamily lunch');
    expect(prompt).not.toContain('Recent outfits');
  });
});

describe('comparing the two generators', () => {
  let auth: TestAuth;
  let user: TestUser;
  const call = (method: 'get' | 'post' | 'put', url = '', as = user) =>
    request(app)[method](`/api/outfit-comparisons${url}`).set('Authorization', `Bearer ${auth.token(as.id)}`);
  const generate = (body: object) =>
    request(app).post('/api/outfits/generate').set('Authorization', `Bearer ${auth.token(user.id)}`).send(body);
  const own = (id: string) => `${user.id}-${id}`;

  /** The two versions run side by side, so the reply depends on which one is asking. */
  const answerBoth = (stylistOutfits = [['tee', 'jeans', 'boots']], originalCount = 1) =>
    fakeCreateCompletion.mockImplementation(async ({ response_format }) => {
      const isStylist = response_format.json_schema.name === 'outfitStylist';
      const numberOf = (id: string) => lastWardrobe.findIndex(({ id: itemId }) => itemId === own(id)) + 1;
      const reply = isStylist
        ? answer(...stylistOutfits.map(ids => ids.map(numberOf)))
        : { outfits: Array(originalCount).fill({ items: ['Item blouse', 'Item skirt', 'Item heels'], justification: '', stylingSuggestions: [] }) };
      return { choices: [{ message: { content: JSON.stringify(reply) } }] };
    });
  let lastWardrobe: WardrobeItem[];

  beforeAll(async () => {
    auth = await startTestAuth();
  });
  afterAll(async () => {
    await auth.close();
    await db.closeDatabase();
  });

  beforeEach(async () => {
    user = await createTestUser('Comparer');
    for (const wardrobeItem of WARDROBE.slice(0, 6)) {
      await db.insertItem({ ...wardrobeItem, id: own(wardrobeItem.id) }, user.id);
    }
    lastWardrobe = await db.getItemsByUser(user.id);
    for (const [index, prompt] of ['Office day', 'Outfits with these boots', 'Picnic', 'Picnic'].entries()) {
      await db.insertSavedOutfit(user.id, {
        id: own(`saved-${index}`), itemIds: [own('tee')], itemTitles: ['Item tee'], prompt, saved: true,
        createdAt: `2026-01-0${index + 1}T00:00:00Z`,
      });
    }
  });
  afterEach(() => cleanupTestUser(user.id));

  it('hides the versions until every request is judged, then counts them', async () => {
    answerBoth();
    expect((await call('get')).body).toEqual({ total: 2, judged: 0 });

    for (const prompt of ['Picnic', 'Office day']) {
      const { body } = await call('post');
      expect(body.open.prompt).toBe(prompt);
      expect(JSON.stringify(body)).not.toMatch(/stylist|original|version/i);
      expect(body.results).toBeUndefined();

      // The original generator adds random items, but its outfit always has the blouse.
      const stylistSide = body.open.left.includes(own('blouse')) ? 'right' : 'left';
      const judged = await call('put', `/${body.open.id}/choice`).send({ choice: stylistSide });
      expect(judged.status).toBe(200);
    }
    expect((await call('get')).body).toEqual({
      total: 2, judged: 2, results: { original: 0, stylist: 2, tie: 0 },
    });
  });

  it('judges the outfits of a request one at a time', async () => {
    answerBoth([['tee', 'jeans', 'boots'], ['tee', 'skirt', 'heels'], ['blouse', 'jeans', 'heels']], 2);
    const first = (await call('post')).body;
    expect(first.open).toMatchObject({ prompt: 'Picnic', outfitNumber: 1, outfitCount: 2 });
    expect([first.open.left, first.open.right]).toContainEqual([own('tee'), own('jeans'), own('boots')]);

    const second = (await call('put', `/${first.open.id}/choice`).send({ choice: 'left' })).body;
    expect(second).toMatchObject({ judged: 0, open: { prompt: 'Picnic', outfitNumber: 2, outfitCount: 2 } });
    expect([second.open.left, second.open.right]).toContainEqual([own('tee'), own('skirt'), own('heels')]);

    const done = (await call('put', `/${second.open.id}/choice`).send({ choice: 'tie' })).body;
    expect(done).toEqual({ total: 2, judged: 1 });
  });

  it('keeps answers about whole sets, and makes an unanswered set again', async () => {
    const outfits = [[own('tee')], [own('blouse')]];
    const set = {
      leftVersion: 'stylist' as const, leftOutfits: outfits, rightVersion: 'original' as const, rightOutfits: outfits,
      createdAt: '2026-01-01T00:00:00Z',
    };
    await db.insertOutfitComparison(user.id, { ...set, id: own('answered'), prompt: 'Picnic' });
    await db.insertOutfitComparison(user.id, { ...set, id: own('open'), prompt: 'Office day' });
    await call('put', `/${own('answered')}/choice`).send({ choice: 'left' });
    expect((await call('get')).body).toEqual({ total: 2, judged: 1 });

    answerBoth();
    const { open } = (await call('post')).body;
    expect(open).toMatchObject({ prompt: 'Office day', outfitCount: 1 });
    const { results } = (await call('put', `/${open.id}/choice`).send({ choice: 'tie' })).body;
    expect(results).toEqual({ original: 0, stylist: 1, tie: 1 });
  });

  it('does not show the new version what the user saved for the same request', async () => {
    answerBoth();
    await call('post');
    const stylistCall = fakeCreateCompletion.mock.calls.find(
      ([{ response_format }]) => response_format.json_schema.name === 'outfitStylist'
    );
    // Four are saved: two for this request, "Picnic"
    const saved = stylistCall[0].messages[1].content.split('# Outfits they saved\n')[1].split('\n\n')[0];
    expect(saved.split('\n')).toHaveLength(2);
  });

  it('keeps an open comparison instead of paying for another', async () => {
    answerBoth();
    const first = await call('post');
    const again = await call('post');
    expect(again.body).toEqual(first.body);
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(2);
  });

  it('saves nothing when the AI fails', async () => {
    expect((await call('post')).status).toBe(503);
    expect((await call('get')).body).toEqual({ total: 2, judged: 0 });
  });

  it('refuses unknown choices and other people\'s comparisons', async () => {
    answerBoth();
    const { id } = (await call('post')).body.open;
    expect((await call('put', `/${id}/choice`).send({ choice: 'stylist' })).status).toBe(400);

    const other = await createTestUser('Other');
    expect((await call('put', `/${id}/choice`, other).send({ choice: 'left' })).status).toBe(404);
    await cleanupTestUser(other.id);
  });

  it('answers the Outfits page with the stylist, and records what it showed', async () => {
    answerBoth();
    const response = await generate({ prompt: 'Picnic' });
    expect(response.body.outfits).toEqual([
      { items: expect.arrayContaining(['Item tee', 'Item jeans', 'Item boots']), justification: 'It works.', stylingSuggestions: [] },
    ]);
    expect(await db.getRecentlyShownOutfits(user.id, 5)).toEqual([[own('tee'), own('jeans'), own('boots')]]);
  });

  it('builds the outfits around the selected items', async () => {
    answerBoth([['tee', 'jeans', 'boots'], ['tee', 'skirt', 'heels']]);
    const response = await generate({ selectedItemIds: [own('skirt')] });
    expect(response.body.outfits).toHaveLength(1);
    expect(response.body.outfits[0].items).toContain('Item skirt');
  });

  it('refuses two selected pairs of shoes before paying for an answer', async () => {
    const response = await generate({ selectedItemIds: [own('boots'), own('heels')] });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Choose at most one pair of shoes and one bag.');
    expect(fakeCreateCompletion).not.toHaveBeenCalled();
  });
});
