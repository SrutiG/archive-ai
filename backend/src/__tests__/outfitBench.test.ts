import type { WardrobeItem } from '../domain';
import { findProblems } from '../scripts/outfitBench/checks';
import { gradeOutfit } from '../scripts/outfitBench/grader';
import { type BenchRun, writeReport } from '../scripts/outfitBench/report';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';
import * as db from '../database';

const item = (id: string, category: string, description?: string): WardrobeItem => ({
  id, title: `Item ${id}`, category, description, createdAt: '2026-01-01T00:00:00Z',
});
const [tee, blouse] = [item('tee', 'Tops'), item('blouse', 'Tops')];
const [jeans, skirt] = [item('jeans', 'Bottoms'), item('skirt', 'Bottoms')];
const [boots, heels] = [item('boots', 'Shoes', 'In repair'), item('heels', 'Shoes')];

const run = (strategy: string, chances: number[]): BenchRun => ({
  strategy,
  ranAt: '2026-01-01T00:00:00Z',
  model: 'test-model',
  dollars: 0.002,
  answers: chances.map((chance, index) => ({
    prompt: `Request ${index}`,
    seconds: 5,
    failure: chance === 0 ? 'It turned the request down.' : undefined,
    outfits: chance === 0 ? [] : [{ titles: ['Item tee', 'Item jeans'], problems: [], graderProblems: ['too plain'], chance }],
  })),
});

describe('checks without a grader', () => {
  it('finds incomplete outfits, extra shoes and repeats', () => {
    const problems = findProblems(
      [[tee, jeans, heels], [tee, jeans, boots], [blouse, skirt], [blouse, jeans, boots, heels]],
      [[blouse, skirt, heels]]
    );
    expect(problems).toEqual([
      [],
      ['repeats another outfit in this answer'],
      ['no shoes', 'repeats an outfit they disliked'],
      ['more than one pair of shoes or bag'],
    ]);
  });
});

describe('the grader', () => {
  beforeAll(() => db.initializeSchema());
  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test';
  });
  afterEach(() => {
    resetFakeAI();
    delete process.env.OPENAI_API_KEY;
  });
  afterAll(() => db.closeDatabase());

  it('sees the request, the item notes, past ratings and past choices', async () => {
    queueAIResponse({ problems: ['boots are in repair'], chance: 10 });
    const rating = {
      id: 'f', itemIds: ['tee'], itemTitles: ['Item tee'], type: 'dislike' as const, feedback: 'Too plain',
      createdAt: '2026-01-01T00:00:00Z',
    };
    const comparison = {
      id: 'c', prompt: 'Office day', choice: 'right' as const, notes: 'A is too plain', createdAt: '2026-01-01T00:00:00Z',
      leftStrategy: 'stylist', leftOutfits: [['tee', 'jeans']], rightStrategy: 'strongStylist', rightOutfits: [['blouse', 'gone']],
    };
    const wholeSets = { ...comparison, notes: 'Hard to say', leftOutfits: [['tee'], ['blouse']] };
    const grade = await gradeOutfit(
      { stylePreferences: 'Mostly black', feedback: [rating], comparisons: [comparison, wholeSets] },
      { prompt: 'Picnic', items: [tee, jeans, boots] },
      [tee, blouse, jeans, boots]
    );

    expect(grade).toEqual({ problems: ['boots are in repair'], chance: 10 });
    const prompt = fakeCreateCompletion.mock.calls[0][0].messages[1].content;
    expect(prompt).toContain('Mostly black');
    expect(prompt).toContain('Disliked | Item tee | because: Too plain');
    expect(prompt).toContain(
      '# Their past choices\nasked for: Office day | A: Item tee + Item jeans | B: Item blouse | B is better | because: A is too plain\n\n'
    );
    expect(prompt).toContain('# Request\nPicnic');
    expect(prompt).toContain('Item boots | Shoes | In repair');
  });
});

describe('the report', () => {
  it('says when one strategy is clearly better', () => {
    const report = writeReport([run('original', [20, 30, 25, 20]), run('stylist', [70, 75, 80, 75])]);
    expect(report).toContain('| stylist | test-model | 4 of 4 | 4 | 0 | 75 | 5 | 0.50 |');
    expect(report).toMatch(/stylist against original:\*\* \+51 points .*The grader sees a clear difference/);
    expect(report).toContain('- **70** Item tee + Item jeans (too plain)');
  });

  it('does not call a winner when the requests disagree', () => {
    expect(writeReport([run('original', [50, 50, 50, 50]), run('stylist', [90, 10, 80, 20])])).toContain('Too close to call');
  });

  it('counts a request without outfits as zero', () => {
    const report = writeReport([run('original', [0, 60])]);
    expect(report).toContain('| 1 of 2 | 1 | 0 | 30 |');
    expect(report).toContain('No outfits. It turned the request down.');
  });
});
