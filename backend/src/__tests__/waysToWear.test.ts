import * as db from '../database';
import type { WardrobeItem } from '../domain';
import { OUTFIT_GENERATORS, type OutfitBrief } from '../services/outfitGenerators';
import { pickWaysToWear } from '../services/outfitGenerators/waysToWear';
import { fakeCreateCompletion, queueAIResponse, resetFakeAI } from './fakeOpenAI';

const item = (id: string, category: string, details: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id,
  title: `Item ${id}`,
  category,
  createdAt: '2026-01-01T00:00:00Z',
  ...details,
});

const TEE = item('tee', 'Tops');
const CARDIGAN = item('cardigan', 'Tops', { title: 'Black Cardigan', subCategory: 'Sweaters' });
const LONG_SKIRT = item('skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['maxi'] });
const JOGGERS = item('joggers', 'Bottoms', { subCategory: 'Joggers', silhouettes: ['tapered-leg', 'full-length'] });
const NARROW_PANTS = item('narrow pants', 'Bottoms', { silhouettes: ['tapered-leg', 'full-length'] });
const WIDE_PANTS = item('wide pants', 'Bottoms', { silhouettes: ['wide-leg', 'full-length'] });
const WOOL_SCARF = item('scarf', 'Accessories', { subCategory: 'Scarf', warmth: 'warm' });
const BOOTS = item('boots', 'Shoes');
const WARDROBE = [TEE, CARDIGAN, LONG_SKIRT, JOGGERS, WIDE_PANTS, WOOL_SCARF, BOOTS, NARROW_PANTS];

const waysFor = (wardrobe: WardrobeItem[], prompt?: string, selectedItems: WardrobeItem[] = []) =>
  pickWaysToWear({ wardrobe, selectedItems, prompt, recentlyWornAnotherWay: [], onlyLikesBlack: false }, 20);
const piecesFor = (...request: Parameters<typeof waysFor>) => new Set(waysFor(...request).flatMap(({ pieces }) => pieces.map(({ item: { id } }) => id)));

describe('picking other ways to wear the pieces someone owns', () => {
  it('finds none in a wardrobe without a piece that allows it', () => {
    expect(waysFor([TEE, JOGGERS, BOOTS])).toEqual([]);
  });

  it('gives no more ideas than asked for', () => {
    expect(pickWaysToWear({ wardrobe: WARDROBE, selectedItems: [], recentlyWornAnotherWay: [], onlyLikesBlack: false }, 1)).toHaveLength(1);
  });

  it.each([
    ['Temperature: 40°F at home', true],
    ['Temperature: 5°C at home', true],
    ['Temperature: 80°F at home', false],
    ['Temperature: 30°C at home', false],
  ])('at "%s", suggests the scarf as a cape: %s', (prompt, suggested) => {
    expect(piecesFor(WARDROBE, prompt).has('scarf')).toBe(suggested);
  });

  it('pins a long skirt up over narrow pants only', () => {
    const [pinned] = waysFor([LONG_SKIRT, NARROW_PANTS, WIDE_PANTS]);
    expect(pinned.pieces).toEqual([{ item: LONG_SKIRT, goesWith: [NARROW_PANTS] }]);
    expect(waysFor([LONG_SKIRT, WIDE_PANTS])).toEqual([]);
  });

  it('never takes joggers in place of narrow pants', () => {
    expect(waysFor([LONG_SKIRT, JOGGERS])).toEqual([]);
    const meshSkirt = item('mesh', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['maxi'], sheerness: 'sheer' });
    expect(waysFor([meshSkirt, JOGGERS])).toEqual([]);
    expect(waysFor([meshSkirt, NARROW_PANTS])).toHaveLength(1);
  });

  it('puts a corset or a tee over a shirt, and a short skirt that is not a skort over pants', () => {
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', silhouettes: ['long-sleeve'] });
    const corset = item('corset', 'Tops', { title: 'Black Corset' });
    const tee = item('graphic tee', 'Tops', { subCategory: 'Tees' });
    const overShirt = waysFor([shirt, corset, tee]).flatMap(({ pieces }) => pieces).filter(({ goesWith }) => goesWith.includes(shirt));
    expect(overShirt.map(({ item }) => item)).toEqual(expect.arrayContaining([corset, tee]));

    const mini = item('mini skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['mini'] });
    expect(waysFor([mini, WIDE_PANTS])).toEqual([expect.objectContaining({ pieces: [{ item: mini, goesWith: [WIDE_PANTS] }] })]);
    expect(waysFor([mini, JOGGERS])).toEqual([]);
    expect(waysFor([{ ...mini, description: 'A pleated skort' }, WIDE_PANTS])).toEqual([]);
  });

  it('lets a piece rest that they lately saw worn in another way, and brings back the longest rested when too little is left', () => {
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', fit: 'relaxed' });
    const piecesAfter = (wardrobe: WardrobeItem[], recentlyWornAnotherWay: string[]) =>
      new Set(pickWaysToWear({ wardrobe, selectedItems: [], recentlyWornAnotherWay, onlyLikesBlack: false }, 20).flatMap(({ pieces }) => pieces.map(({ item: { id } }) => id)));

    expect(piecesAfter([shirt, CARDIGAN], ['cardigan'])).toEqual(new Set(['shirt']));
    expect(piecesAfter([CARDIGAN, LONG_SKIRT, NARROW_PANTS], ['cardigan', 'skirt'])).toEqual(new Set(['skirt', 'cardigan']));
    expect(piecesAfter([shirt, CARDIGAN], ['cardigan', 'shirt'])).toEqual(new Set(['shirt']));
  });

  it('ties a scarf only where it is long enough to go around', () => {
    const scarf = (size: string) =>
      item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight', description: `Measures ${size}.` });
    const SASH = expect.objectContaining({ how: expect.stringContaining('sash') });
    expect(waysFor([scarf('50cm x 50cm (20" x 20")')])).not.toContainEqual(SASH);
    expect(waysFor([scarf('90 x 90 cm')])).toContainEqual(SASH);
  });

  it('ties a light coat at the waist over pants that are not wide, and only when it is not needed for warmth', () => {
    const trench = item('trench', 'Outerwear', { subCategory: 'Trench', warmth: 'medium', silhouettes: ['long'] });
    expect(waysFor([trench, NARROW_PANTS], 'Temperature: 65°F')).toMatchObject([{ pieces: [{ item: trench, goesWith: [NARROW_PANTS] }] }]);
    expect(waysFor([trench, NARROW_PANTS], 'Temperature: 45°F')).toEqual([]);
    expect(waysFor([trench, WIDE_PANTS], 'Temperature: 65°F')).toEqual([]);
  });

  it('tucks wide pants into tall laced boots only', () => {
    const laced = item('laced', 'Shoes', { title: 'Black Combat Boots', subCategory: 'Boots', silhouettes: ['mid-calf'] });
    const canvasPants = item('canvas pants', 'Bottoms', { subCategory: 'Pants', silhouettes: ['wide-leg'] });
    expect(waysFor([canvasPants, laced])).toMatchObject([{ pieces: [{ item: canvasPants, goesWith: [laced] }] }]);
    expect(waysFor([canvasPants, { ...laced, title: 'Black Chelsea Boots' }])).toEqual([]);
  });

  it('knots a silk scarf as a necktie only under a shirt collar', () => {
    const scarf = item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight' });
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', silhouettes: ['collared'] });
    const necktie = expect.objectContaining({ how: expect.stringContaining('necktie') });
    expect(waysFor([scarf, shirt])).toContainEqual(necktie);
    expect(waysFor([scarf, TEE])).not.toContainEqual(necktie);
  });

  it('crosses belts only for someone who owns two', () => {
    const belts = ['thin', 'wide'].map(id => item(id, 'Accessories', { subCategory: 'Belt' }));
    expect(waysFor(belts)).toHaveLength(1);
    expect(waysFor(belts.slice(1))).toEqual([]);
  });

  it('puts a jacket over a blazer only when the jacket is the shorter one', () => {
    const blazer = item('blazer', 'Outerwear', { subCategory: 'Blazer', colors: ['purple'], fabrics: ['leather'], silhouettes: ['hip-length', 'lapel'] });
    const jacket = (length: 'cropped' | 'hip-length') =>
      item('jacket', 'Outerwear', { subCategory: 'Jacket', colors: ['black'], silhouettes: [length] });
    expect(waysFor([blazer, jacket('cropped')])).toMatchObject([{ isCombination: true, pieces: [{ goesWith: [blazer] }] }]);
    expect(waysFor([blazer, jacket('hip-length')])).toEqual([]);
  });

  it('repeats a color at both ends only when the shoes have a shade of it', () => {
    const top = item('top', 'Tops', { colors: ['eggplant'] });
    const shoes = (color: 'purple' | 'black') => item('shoes', 'Shoes', { colors: [color] });
    expect(waysFor([top, shoes('purple')])).toMatchObject([{ isCombination: true }]);
    expect(waysFor([top, shoes('black')])).toEqual([]);
  });

  it('leaves two dark colors out for a person who only likes to wear black', () => {
    const wardrobe = [item('dark top', 'Tops', { colors: ['eggplant'] }), item('dark skirt', 'Bottoms', { colors: ['navy'] })];
    const waysOf = (onlyLikesBlack: boolean) => pickWaysToWear({ wardrobe, selectedItems: [], recentlyWornAnotherWay: [], onlyLikesBlack }, 20);
    expect(waysOf(false)).toHaveLength(1);
    expect(waysOf(true)).toEqual([]);
  });

  it('keeps at least half for other ways to wear a piece when there are enough', () => {
    const twoDarks = [item('dark top', 'Tops', { colors: ['navy'] }), item('dark pants', 'Bottoms', { colors: ['burgundy'] })];
    const belts = ['thin', 'wide'].map(id => item(id, 'Accessories', { subCategory: 'Belt' }));
    const ways = pickWaysToWear({ wardrobe: [...WARDROBE, ...belts, ...twoDarks], selectedItems: [], prompt: 'Temperature: 40°F', recentlyWornAnotherWay: [], onlyLikesBlack: false }, 2);
    expect(ways.filter(({ isCombination }) => isCombination)).toHaveLength(1);
  });

  it('leaves out pieces that hurt after a few minutes, are worn alone, or cannot go with what the user picked', () => {
    expect(waysFor([{ ...CARDIGAN, comfort: 'few-minutes' }])).toEqual([]);
    expect(waysFor([{ ...CARDIGAN, layering: 'alone' }])).toEqual([]);
    const picked = item('silk scarf', 'Accessories', { subCategory: 'Scarf' });
    expect(piecesFor([WOOL_SCARF, picked], 'Temperature: 40°F', [picked]).has('scarf')).toBe(false);
  });
});

describe('other ways to wear a piece in a set of outfits', () => {
  const HEADING = '# Ways to wear a piece';
  const makeOutfits = (prompt: string, recentOutfits: string[][] = []) => {
    const brief: OutfitBrief = {
      wardrobe: WARDROBE, prompt, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits, recentlyWornAnotherWay: [], onlyLikesBlack: false,
    };
    return OUTFIT_GENERATORS.stylist.makeOutfits(brief);
  };
  const prompts = (): string[] => fakeCreateCompletion.mock.calls.map(([call]) => call.messages[1].content);
  const outfit = { items: [1, 4, 7], reason: 'It works.', tips: ['Roll the cuffs.'] };

  beforeAll(() => db.initializeSchema());
  afterAll(() => db.closeDatabase());

  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test';
  });

  afterEach(() => {
    resetFakeAI();
    delete process.env.OPENAI_API_KEY;
  });

  it.each([
    ['Surprise (things you would not have put together yourself)', 'Build outfit 1, outfit 2, outfit 3, and outfit 4 around'],
    ['Bold (unusual pairings and statement pieces)', 'Build outfit 1, outfit 2, and outfit 3 around'],
  ])('are named for %s, and not again when the set is filled up', async (boldness, task) => {
    queueAIResponse({ outfits: [outfit] });
    queueAIResponse({ outfits: [] });
    await makeOutfits(`Boldness: ${boldness}. Temperature: 40°F at home`);

    const [first, second] = prompts();
    expect(first.split(HEADING)[1]).toContain(task);
    expect(second).not.toContain(HEADING);
  });

  it.each(['Boldness: Safe (easy, familiar combinations)', 'Something bold for brunch'])('are left out for "%s"', async prompt => {
    queueAIResponse({ outfits: [outfit] });
    await makeOutfits(prompt);
    expect(prompts()[0]).not.toContain(HEADING);
  });

  it('make an outfit new when most of its clothes were shown lately, but not when all of them were', async () => {
    const worn = [{ item: 2, how: 'Wear it back to front' }];
    const backToFront = { ...outfit, items: [1, 2, 4, 7], worn };
    queueAIResponse({ outfits: [backToFront, { ...outfit, items: [1, 3, 7] }] });
    const almostTheSame = await makeOutfits('Boldness: Bold', [['cardigan', 'joggers', 'boots']]);
    expect(almostTheSame.outfits[0].worn).toHaveLength(1);

    queueAIResponse({ outfits: [backToFront, { ...outfit, items: [1, 3, 7] }] });
    const theSame = await makeOutfits('Boldness: Bold', [['tee', 'cardigan', 'joggers', 'boots']]);
    expect(theSame.outfits.map(({ worn: ways }) => ways)).toEqual([[]]);
  });

  it('are shown first in the tips, and the piece is in the outfit even when the AI leaves it out of the items', async () => {
    const how = 'Wear it back to front, buttoned down the back';
    queueAIResponse({ outfits: [{ ...outfit, worn: [{ item: 2, how }] }] });
    const { outfits } = await makeOutfits('Boldness: Surprise');

    expect(outfits[0].items).toContain(CARDIGAN);
    expect(outfits[0].worn).toEqual([{ itemId: 'cardigan', how }]);
    expect(outfits[0].tips).toEqual([`Black Cardigan: ${how}`, 'Roll the cuffs.']);
  });
});
