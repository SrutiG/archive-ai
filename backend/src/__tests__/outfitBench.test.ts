import type { WardrobeItem } from '../domain';
import {
  type CheckContext, type CheckCount, type CheckedOutfit, countProblems, findProblems, findSetProblems,
} from '../scripts/outfitBench/checks';
import { describeAgreement, type GradedJudgment, splitJudgments } from '../scripts/outfitBench/agreement';
import { gradeForAnyone, gradeForPerson, type Judgment } from '../scripts/outfitBench/grader';
import {
  chanceOfLuck, findRegressions, type RegressionRun, writeRegressionReport,
} from '../scripts/outfitBench/regressionReport';
import { findDisliked } from '../scripts/outfitBench/snapshot';
import { describeTestRequest } from '../scripts/outfitBench/testRequests';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import * as db from '../database';

const item = (id: string, category: string, description?: string): WardrobeItem => ({
  id, title: `Item ${id}`, category, description, createdAt: '2026-01-01T00:00:00Z',
});
const [tee, blouse] = [item('tee', 'Tops'), item('blouse', 'Tops')];
const [jeans, skirt] = [item('jeans', 'Bottoms'), item('skirt', 'Bottoms')];
const [boots, heels] = [item('boots', 'Shoes', 'In repair'), item('heels', 'Shoes')];

const context: CheckContext = { wardrobe: [tee, jeans, boots], selectedItems: [], styleRules: [], disliked: [] };
const wear = (...items: WardrobeItem[]): CheckedOutfit => ({ items, worn: [] });
const problemsOf = (items: WardrobeItem[], asked: Partial<CheckContext> = {}) => findProblems([wear(...items)], { ...context, ...asked })[0];
const setProblemsOf = (outfits: CheckedOutfit[], asked: Partial<CheckContext> = {}) =>
  findSetProblems({ outfits, fahrenheit: asked.fahrenheit ?? null }, { ...context, ...asked });

describe('checks on an outfit', () => {
  const coat: WardrobeItem = { ...item('coat', 'Outerwear'), warmth: 'warm' };
  const maxi: WardrobeItem = { ...skirt, subCategory: 'Skirt', silhouettes: ['maxi'] };

  it('finds incomplete outfits, extra shoes and outfits they disliked', () => {
    expect(problemsOf([tee, jeans, heels])).toEqual([]);
    expect(problemsOf([blouse, jeans, boots, heels])).toEqual(['two of what is worn once, such as shoes, bags or hats']);
    expect(problemsOf([blouse, skirt], { disliked: [[blouse, skirt, heels]] })).toEqual([
      'no top, bottom or shoes', 'the same clothes as an outfit they disliked',
    ]);
  });

  it('allows an outfit without shoes in a wardrobe that has none', () => {
    expect(problemsOf([tee, jeans], { wardrobe: [tee, jeans] })).toEqual([]);
  });

  it('finds what the person ruled out or asked for', () => {
    const rule = { id: 'r', text: 'Never', neverTogether: [['tee'], ['boots']] as [string[], string[]], createdAt: '' };
    expect(problemsOf([tee, jeans, boots], { styleRules: [rule] })).toEqual(['pieces that they never wear together']);
    expect(problemsOf([tee, jeans, boots], { styleRules: [rule], selectedItems: [tee, boots] })).toEqual([]);
    expect(problemsOf([tee, jeans, boots], { selectedItems: [heels] })).toEqual(['leaves out a piece that they asked for']);
    expect(problemsOf([{ ...blouse, layering: 'alone' }, tee, jeans, boots])).toEqual(['layers a piece that they only wear alone']);
  });

  it('finds pieces that are not comfortable for long enough, unless they picked them', () => {
    const allDay = [tee, jeans, boots].map((piece): WardrobeItem => ({ ...piece, comfort: 'all-day' }));
    const stiff: WardrobeItem = { ...blouse, comfort: 'few-hours' };
    expect(problemsOf(allDay, { comfort: 'all-day' })).toEqual([]);
    expect(problemsOf([...allDay, stiff], { comfort: 'all-day' })).toEqual(['not comfortable for as long as they asked']);
    expect(problemsOf([...allDay, stiff], { comfort: 'all-day', selectedItems: [stiff] })).toEqual([]);
  });

  it('finds pants that a skirt hides, unless the skirt is worn in another way', () => {
    const items = [tee, maxi, jeans, boots];
    expect(problemsOf(items)).toEqual(['pants that cannot be seen under a long skirt']);
    expect(findProblems([{ items, worn: [{ itemId: 'skirt', how: 'Pin it up at one hip' }] }], context)).toEqual([[]]);
    expect(problemsOf([tee, { ...maxi, silhouettes: ['mini'] }, jeans, boots])).toEqual([]);
  });

  it('finds skorts over pants, and two pairs of pants unless it freezes', () => {
    const joggers: WardrobeItem = { ...item('joggers', 'Bottoms'), subCategory: 'Joggers' };
    const skort: WardrobeItem = { ...skirt, subCategory: 'Skirt', description: 'A pleated skort' };
    expect(problemsOf([tee, skort, jeans, boots])).toEqual(['a skort over pants']);
    expect(problemsOf([tee, joggers, jeans, boots])).toEqual(['two pairs of pants when it is not freezing']);
    expect(problemsOf([tee, blouse, coat, joggers, jeans, boots], { fahrenheit: 20 })).toEqual([]);
  });

  it('wants another top with a sheer one', () => {
    const sheer: WardrobeItem = { ...blouse, sheerness: 'sheer' };
    expect(problemsOf([sheer, jeans, boots])).toEqual(['a sheer top without another top']);
    expect(problemsOf([sheer, tee, jeans, boots])).toEqual([]);
  });

  it('checks warmth only when the request gives a temperature', () => {
    const cold = ['no outerwear at 50°F or below'];
    expect(problemsOf([tee, jeans, boots])).toEqual([]);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 50 })).toEqual(cold);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 51 })).toEqual([]);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 32 })).toEqual([
      ...cold, 'no warm coat at 32°F or below', 'too few layers for freezing weather',
    ]);
    expect(problemsOf([tee, blouse, coat, jeans, boots], { fahrenheit: 5 })).toEqual(['too few layers for freezing weather']);
    expect(problemsOf([tee, coat, jeans, boots], { fahrenheit: 75 })).toEqual(['a warm sweater or coat above 70°F']);
  });

  it('wants covered legs in the rain', () => {
    const shorts: WardrobeItem = { ...item('shorts', 'Bottoms'), subCategory: 'Shorts' };
    expect(problemsOf([tee, shorts, boots], { mayRain: true })).toEqual(['bare legs in the rain']);
    expect(problemsOf([tee, jeans, boots], { mayRain: true })).toEqual([]);
  });
});

describe('checks on a set', () => {
  const pieces = (category: string, name: string) => Array.from({ length: 5 }, (_, index) => item(`${name}${index}`, category));
  const [tops, sweaters, pants, coats] = [pieces('Tops', 'top'), pieces('Tops', 'sweater'), pieces('Bottoms', 'pants'), pieces('Outerwear', 'coat')];
  const wardrobe = [...tops, ...sweaters, ...pants, ...coats, boots];
  const layered = tops.map((top, index) => wear(top, sweaters[index], pants[index], coats[index], boots));

  it('finds nothing wrong with five different, layered outfits', () => {
    expect(setProblemsOf(layered, { wardrobe, fahrenheit: 45 })).toEqual([]);
  });

  it('finds sets that are too small, or have nearly the same outfit twice', () => {
    expect(setProblemsOf([layered[0], wear(...layered[0].items.slice(0, 4), heels)])).toEqual([
      'fewer than five outfits', 'two outfits that are nearly the same',
    ]);
  });

  it('finds a coat in three outfits, unless it is bitterly cold or might rain', () => {
    const sameCoat = tops.map((top, index) => wear(top, sweaters[index], pants[index], coats[0], boots));
    expect(setProblemsOf(sameCoat, { wardrobe, fahrenheit: 45 })).toEqual(['the same coat or jacket in three outfits or more']);
    expect(setProblemsOf(sameCoat, { wardrobe, fahrenheit: 5 })).toEqual([]);
    expect(setProblemsOf(sameCoat, { wardrobe, fahrenheit: 45, mayRain: true })).toEqual([]);
  });

  it('allows two outfits with one layer less below 60°F', () => {
    const light = tops.map((top, index) => wear(top, pants[index], coats[index], boots));
    const problem = 'three outfits or more without layers below 60°F';
    expect(setProblemsOf([...light.slice(0, 2), ...layered.slice(2)], { wardrobe, fahrenheit: 45 })).toEqual([]);
    expect(setProblemsOf([...light.slice(0, 3), ...layered.slice(3)], { wardrobe, fahrenheit: 45 })).toEqual([problem]);
    expect(setProblemsOf(light, { wardrobe, fahrenheit: 55 })).toEqual([]);
  });

  it('wants a new way to wear something in bold sets, and none in safe ones', () => {
    const [first, ...others] = layered;
    const withIdea = [{ ...first, worn: [{ itemId: 'top0', how: 'Back to front' }] }, ...others];
    expect(setProblemsOf(layered, { wardrobe, boldness: 'surprise' })).toEqual(['no piece worn in a new way in a bold or surprise set']);
    expect(setProblemsOf(withIdea, { wardrobe, boldness: 'surprise' })).toEqual([]);
    expect(setProblemsOf(withIdea, { wardrobe, boldness: 'safe' })).toEqual(['a piece worn in a new way in a safe set']);
  });

  it('finds a temperature that the AI read wrong, but not one that it rounded', () => {
    const read = (fahrenheit: number | null, asked?: number) =>
      findSetProblems({ outfits: layered, fahrenheit }, { ...context, wardrobe, fahrenheit: asked });
    expect(read(54, 53.6)).toEqual([]);
    expect(read(12, 53.6)).toEqual(['dressed for another temperature']);
    expect(read(60)).toEqual(['dressed for another temperature']);
  });
});

describe('the regression test', () => {
  const count = (failed: number, checked = 150, mustNeverHappen = false): CheckCount => ({ problem: 'bare legs', mustNeverHappen, checked, failed });
  const regressionRun = (counts: CheckCount[]): RegressionRun => ({
    strategy: 'stylist', model: 'test-model', ranAt: '2026-01-01T00:00:00Z', dollars: 0.11, counts,
    answers: [{ prompt: 'Picnic', problems: ['fewer than five outfits'], outfits: [{ titles: ['Tee', 'Jeans'], worn: ['Tee: Back to front'], problems: ['bare legs'], critiques: ['Not their style: Too plain.'] }] }],
  });
  const compare = (before: CheckCount, now: CheckCount) => findRegressions(regressionRun([now]), regressionRun([before]));

  it('fails when a problem is clearly more common than before, and not for a few more', () => {
    expect(compare(count(0), count(3))).toEqual([]);
    expect(compare(count(0), count(7))).toEqual(['bare legs']);
    expect(compare(count(20), count(24))).toEqual([]);
    expect(compare(count(20), count(5))).toEqual([]);
  });

  it('computes the chance of luck like the lady tasting tea', () => {
    expect(chanceOfLuck(count(1, 4), count(3, 4))).toBeCloseTo(17 / 70);
  });

  it('fails for a single case of what must never happen, even without a baseline', () => {
    expect(findRegressions(regressionRun([count(1, 150, true), count(50)]))).toEqual(['bare legs']);
  });

  it('counts each check only where it applies', () => {
    const answer = (asked: Partial<CheckContext>) => ({
      set: { outfits: [wear(tee, jeans, boots), wear(blouse, jeans, boots)], fahrenheit: null },
      context: { ...context, ...asked },
    });
    const counts = countProblems([answer({ fahrenheit: 40 }), answer({})]);
    expect(counts).toContainEqual({ problem: 'no outerwear at 50°F or below', mustNeverHappen: false, checked: 2, failed: 2 });
    expect(counts).toContainEqual({ problem: 'fewer than five outfits', mustNeverHappen: false, checked: 2, failed: 2 });
  });

  it('reports the verdict first, then every outfit', () => {
    const report = writeRegressionReport(regressionRun([count(7)]), regressionRun([count(0)]));
    expect(report).toMatch(/^# Failed: bare legs/);
    expect(report).toContain('| bare legs | 0 of 150 | 7 of 150 | **worse** |');
    expect(report).toContain('## Picnic\n\n**fewer than five outfits**\n\n- Tee + Jeans (Tee: Back to front; **bare legs**)\n  - Not their style: Too plain.');
  });

  it('writes requests in the words of the outfit form', () => {
    expect(
      describeTestRequest({ occasion: 'Hike', celsius: 12, fahrenheit: 53.6, boldness: 'safe', comfort: 'all-day', mayRain: true })
    ).toBe('Hike. Stays comfortable: all day. Boldness: safe (easy, familiar combinations). Temperature: 12°C. It might rain');
  });
});

it('forgets a dislike of clothes that they liked for another plan', () => {
  const rate = (type: 'like' | 'dislike', itemIds: string[]) => ({ id: type, itemIds, itemTitles: [], type, createdAt: '' });
  const feedback = [rate('dislike', ['tee', 'jeans', 'boots']), rate('like', ['tee', 'jeans', 'heels']), rate('dislike', ['blouse', 'jeans'])];
  expect(findDisliked(feedback, [tee, blouse, jeans, boots, heels])).toEqual([[blouse, jeans]]);
});

describe('the graders', () => {
  beforeAll(() => db.initializeSchema());
  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test';
  });
  afterEach(() => {
    resetFakeAI();
    delete process.env.OPENAI_API_KEY;
  });
  afterAll(() => db.closeDatabase());

  const outfit = {
    prompt: 'Picnic',
    items: [tee, { ...jeans, fit: 'oversized', silhouettes: ['wide-leg'], formalities: ['casual'] } as WardrobeItem, boots],
    worn: [{ itemId: 'tee', how: 'Back to front' }],
  };
  const sentPrompt = () => fakeCreateCompletion.mock.calls[0][0].messages[1].content;

  it('sees the request, the notes on the pieces and how they are worn', async () => {
    queueAIResponse({ critique: 'The boots are in repair.', verdict: 'fail' });
    expect(await gradeForAnyone(outfit)).toEqual({ critique: 'The boots are in repair.', verdict: 'fail' });
    expect(sentPrompt()).toContain('# Request\nPicnic');
    expect(sentPrompt()).toContain('Item tee | Tops | worn like this: Back to front');
    expect(sentPrompt()).toContain('Item jeans | Bottoms | fit: oversized | shape: wide-leg | formality: casual');
    expect(sentPrompt()).toContain('Item boots | Shoes | In repair');
  });

  it('knows the taste, rules and earlier judgments when it stands in for one person', async () => {
    queueAIResponse({ critique: 'Fine.', verdict: 'pass' });
    await gradeForPerson(
      {
        stylePreferences: 'Mostly black',
        styleRules: ['No bulky shoes'],
        judgments: [{ prompt: 'Office day', items: [tee, skirt], verdict: 'fail', reason: 'Too\nplain' }],
      },
      outfit
    );
    expect(sentPrompt()).toContain('Mostly black');
    expect(sentPrompt()).toContain('- No bulky shoes');
    expect(sentPrompt()).toContain('FAIL | asked for: Office day | Item tee + Item skirt | Too plain');
    expect(sentPrompt()).toContain('# Request\nPicnic');
  });

  it('never learns from another outfit for the request that it is tested on', () => {
    const judge = (prompt?: string): Judgment => ({ prompt, items: [tee], verdict: 'pass' });
    const judgments = [...['a', 'b', 'c', 'a', 'd', 'e', 'f', 'b'].map(judge), judge(), judge()];
    const groups = splitJudgments(judgments);
    expect(groups.flat()).toHaveLength(judgments.length);
    const groupsWith = (prompt: string) => groups.filter(group => group.some(judgment => judgment.prompt === prompt));
    expect(groupsWith('a')).toHaveLength(1);
    expect(groupsWith('b')).toHaveLength(1);
    expect(groups.filter(group => group.some(({ prompt }) => !prompt))).toHaveLength(2);
  });

  it('is compared with what the person said about each kind of problem', () => {
    const graded = (judgment: Omit<Judgment, 'items'>, forAnyone: 'pass' | 'fail', forPerson: 'pass' | 'fail'): GradedJudgment => (
      { judgment: { ...judgment, items: [tee] }, forAnyone, forPerson }
    );
    expect(describeAgreement([
      graded({ verdict: 'fail', wrongForAnyone: true }, 'fail', 'pass'),
      graded({ verdict: 'fail', wrongForAnyone: false }, 'pass', 'pass'),
      graded({ verdict: 'pass', wrongForAnyone: false }, 'fail', 'pass'),
      graded({ verdict: 'fail' }, 'pass', 'fail'),
    ])).toBe([
      'Wrong for anyone: agrees on 2 of 3 (67%). Fails 1 of 1 that they failed, and 1 of 2 that they passed.',
      'Not their style: agrees on 1 of 2 (50%). Fails 0 of 1 that they failed, and 0 of 1 that they passed.',
      'Turned down for either reason: agrees on 2 of 4 (50%). Fails 2 of 3 that they failed, and 1 of 1 that they passed.',
    ].join('\n'));
  });
});
