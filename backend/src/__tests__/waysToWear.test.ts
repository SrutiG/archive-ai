import * as db from '../database';
import type { SeenOutfit, WardrobeItem } from '../domain';
import { OUTFIT_GENERATORS, type OutfitBrief } from '../services/outfitGenerators';
import { OTHER_WAYS } from '../services/outfitGenerators/otherWays';
import { planOutfits } from '../services/outfitGenerators/outfitPlans';
import type { IdeaBoldness } from '../services/outfitGenerators/pieceKinds';
import { explainWorn, findWaysToWear, isAsBoldAs, nameWaysSeenLately, type Occasion } from '../services/outfitGenerators/waysToWear';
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
const LONG_SKIRT = item('skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['maxi', 'a-line'] });
const JOGGERS = item('joggers', 'Bottoms', { subCategory: 'Joggers', silhouettes: ['tapered-leg', 'full-length'] });
const NARROW_PANTS = item('narrow pants', 'Bottoms', { silhouettes: ['tapered-leg', 'full-length'] });
const WIDE_PANTS = item('wide pants', 'Bottoms', { silhouettes: ['wide-leg', 'full-length'] });
const WOOL_SCARF = item('scarf', 'Accessories', { subCategory: 'Scarf', warmth: 'warm' });
const BOOTS = item('boots', 'Shoes');
const WARDROBE = [TEE, CARDIGAN, LONG_SKIRT, JOGGERS, WIDE_PANTS, WOOL_SCARF, BOOTS, NARROW_PANTS];

const waysFor = (wardrobe: WardrobeItem[], prompt?: string, selectedItems: WardrobeItem[] = []) =>
  findWaysToWear({ wardrobe, selectedItems, prompt, seenOutfits: [], onlyLikesBlack: false, boldness: 'surprise' });
/** Only the ways with this idea, because a piece often allows others too. */
const waysNamed = (name: string, ...request: Parameters<typeof waysFor>) => waysFor(...request).filter(way => way.name === name);
const piecesFor = (...request: Parameters<typeof waysFor>) => new Set(waysFor(...request).flatMap(({ pieces }) => pieces.map(({ item: { id } }) => id)));

describe('picking other ways to wear the pieces someone owns', () => {
  it('finds none in a wardrobe without a piece that allows it', () => {
    expect(waysFor([TEE, JOGGERS, BOOTS])).toEqual([]);
  });

  it('gives no more ideas than asked for', () => {
    expect(planOutfits({ wardrobe: WARDROBE, selectedItems: [], prompt: 'Temperature: 60°F', seenOutfits: [], onlyLikesBlack: false, boldness: 'surprise' }, 1)).toHaveLength(1);
  });

  it.each([
    ['Temperature: 40°F at home', true],
    ['Temperature: 5°C at home', true],
    ['Temperature: 80°F at home', false],
    ['Temperature: 30°C at home', false],
  ])('at "%s", suggests the scarf as a cape: %s', (prompt, suggested) => {
    expect(piecesFor(WARDROBE, prompt).has('scarf')).toBe(suggested);
  });

  it('names no warm piece for an idea in the heat', () => {
    const scarf = item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight' });
    const pants = (id: string, fabric: 'wool' | 'linen') => item(id, 'Bottoms', { title: `Trousers in ${fabric}`, subCategory: 'Pants', fabrics: [fabric] });
    const [way] = waysNamed('a scarf through the belt loops', [scarf, pants('wool pants', 'wool'), pants('linen pants', 'linen')], 'Temperature: 110°F at home');
    expect(way.pieces.flatMap(({ goesWith }) => goesWith.map(({ id }) => id))).toEqual(['linen pants']);
  });

  it('pins a long skirt up over narrow pants only', () => {
    const PINNED = 'a skirt pinned up over pants';
    const [pinned] = waysNamed(PINNED, [LONG_SKIRT, NARROW_PANTS, WIDE_PANTS]);
    expect(pinned.pieces).toEqual([{ item: LONG_SKIRT, goesWith: [NARROW_PANTS] }]);
    expect(waysNamed(PINNED, [LONG_SKIRT, WIDE_PANTS])).toEqual([]);
  });

  it('never takes joggers in place of narrow pants', () => {
    expect(waysNamed('a skirt pinned up over pants', [LONG_SKIRT, JOGGERS])).toEqual([]);
    const meshSkirt = item('mesh', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['maxi'], sheerness: 'sheer' });
    expect(waysFor([meshSkirt, JOGGERS])).toEqual([]);
    expect(waysFor([meshSkirt, NARROW_PANTS])).toHaveLength(1);
  });

  it('puts a corset or a tee over a shirt, and a short skirt that is not a skort over pants', () => {
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', silhouettes: ['long-sleeve'] });
    const corset = item('corset', 'Tops', { title: 'Black Corset' });
    const tee = item('graphic tee', 'Tops', { subCategory: 'Tees' });
    for (const top of [corset, tee]) {
      expect(waysFor([shirt, top]).flatMap(({ pieces }) => pieces)).toContainEqual({ item: top, goesWith: [shirt] });
    }

    const mini = item('mini skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['mini'] });
    expect(waysFor([mini, WIDE_PANTS])).toEqual([expect.objectContaining({ pieces: [{ item: mini, goesWith: [WIDE_PANTS] }] })]);
    expect(waysFor([mini, JOGGERS])).toEqual([]);
    expect(waysFor([{ ...mini, description: 'A pleated skort' }, WIDE_PANTS])).toEqual([]);
  });

  describe('after the person has seen an idea', () => {
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', fit: 'relaxed', silhouettes: ['long-sleeve', 'hip-length'] });
    const wardrobe = [shirt, CARDIGAN, WIDE_PANTS, NARROW_PANTS, LONG_SKIRT];
    const PLAIN: SeenOutfit = { itemIds: [], worn: [] };
    const BACK_TO_FRONT: SeenOutfit = { itemIds: ['another shirt'], worn: [{ itemId: 'another shirt', how: 'Wear it back-to-front' }] };
    const NAME = 'a shirt or cardigan back to front';
    const after = (seenOutfits: SeenOutfit[]): Occasion => ({ wardrobe, selectedItems: [], seenOutfits, onlyLikesBlack: false, boldness: 'surprise' });
    const namesAfter = (seenOutfits: SeenOutfit[]) => findWaysToWear(after(seenOutfits)).map(({ name }) => name);

    it('offers it last, for any piece, and names it as seen lately', () => {
      expect(namesAfter([BACK_TO_FRONT]).at(-1)).toBe(NAME);
      expect(nameWaysSeenLately(after([BACK_TO_FRONT]))).toEqual([NAME]);
      expect(nameWaysSeenLately(after([...Array.from({ length: 40 }, () => PLAIN), BACK_TO_FRONT]))).toEqual([]);
    });

    it('asks for something more once they saw it three times', () => {
      const isBoldEnough = (seenOutfits: SeenOutfit[]) => findWaysToWear(after(seenOutfits)).find(({ name }) => name === NAME)?.isBoldEnough;
      const longAgo = Array.from({ length: 50 }, () => PLAIN);
      expect(isBoldEnough([...longAgo, BACK_TO_FRONT, BACK_TO_FRONT])).toBe(true);
      expect(isBoldEnough([...longAgo, BACK_TO_FRONT, BACK_TO_FRONT, BACK_TO_FRONT])).toBe(false);
    });

    it('tells from the clothes that they saw a combination', () => {
      const sheerSkirt = item('mesh', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['maxi'], sheerness: 'sheer' });
      const NAME_OF_COMBINATION = 'a see-through skirt over shorts or trousers';
      const isStillBold = (itemIds: string[]) =>
        findWaysToWear({
          ...after(Array.from({ length: 3 }, () => ({ itemIds, worn: [] }))), wardrobe: [...wardrobe, sheerSkirt], boldness: 'bold',
        }).find(({ name }) => name === NAME_OF_COMBINATION)?.isBoldEnough;
      expect(isStillBold(['mesh', 'narrow pants'])).toBe(false);
      expect(isStillBold(['mesh', 'wide pants'])).toBe(true);
    });

    it('takes a piece that was not worn in another way lately, when there is one', () => {
      const worn = [{ itemId: 'shirt', how: 'Gathered' }];
      const others = ['second', 'third', 'fourth'].map(id => ({ ...shirt, id }));
      const ways = findWaysToWear({ ...after([{ itemIds: ['shirt'], worn }]), wardrobe: [shirt, ...others] });
      expect(ways.flatMap(({ pieces }) => pieces.map(({ item: { id } }) => id))).not.toContain('shirt');
    });

    it('is offered only once in a set', () => {
      expect(namesAfter([]).filter(name => name === NAME)).toHaveLength(1);
    });
  });

  describe('by boldness', () => {
    const belts = ['thin', 'wide'].map(id => item(id, 'Accessories', { subCategory: 'Belt' }));
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', fit: 'relaxed', silhouettes: ['collared', 'long-sleeve', 'hip-length'] });
    const sweater = item('sweater', 'Tops', { subCategory: 'Sweaters', fit: 'relaxed' });
    const tank = item('tank', 'Tops', { title: 'Black Tank', subCategory: 'Tanks & Camis', fit: 'slim' });
    const scarf = item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight' });
    const wardrobe = [CARDIGAN, ...belts, shirt, sweater, tank, scarf];
    const occasion = (boldness: IdeaBoldness, seenOutfits: SeenOutfit[] = []): Occasion =>
      ({ wardrobe, selectedItems: [], seenOutfits, onlyLikesBlack: false, boldness });

    it('never offers an idea that is bolder than asked', () => {
      const names = new Set(findWaysToWear(occasion('balanced')).map(({ name }) => name));
      const balanced = new Set(OTHER_WAYS.filter(({ boldness }) => boldness === 'balanced').map(({ name }) => name));
      expect(names.size).toBeGreaterThan(0);
      expect([...names].filter(name => !balanced.has(name))).toEqual([]);
    });

    it('never builds an outfit around one milder idea, but puts two of them together', () => {
      const plans = planOutfits(occasion('surprise'), 6);
      expect(plans.filter(([way, other]) => !way.isBoldEnough && !other)).toEqual([]);
      const pairs = plans.filter(({ length }) => length === 2);
      expect(pairs.length).toBeGreaterThan(0);
      for (const pair of pairs) expect(pair.some(({ isMuchMilder }) => !isMuchMilder)).toBe(true);
    });

    it('never puts two ideas for a top in one outfit, or gives two outfits the same piece', () => {
      const plans = planOutfits(occasion('surprise'), 6).map(plan => plan.flatMap(({ pieces }) => pieces.map(({ item: piece }) => piece)));
      for (const pieces of plans) expect(pieces.filter(({ category }) => category === 'Tops').length).toBeLessThan(2);
      const ids = plans.flat().map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('takes milder ideas rather than the bold ones that they have just seen', () => {
      const surprises = OTHER_WAYS.filter(({ boldness }) => boldness === 'surprise').map(({ how }) => ({ itemId: 'x', how }));
      const [plan] = planOutfits(occasion('surprise', [{ itemIds: [], worn: surprises }]), 1);
      expect(plan.map(({ isBoldEnough }) => isBoldEnough)).toEqual([false, false]);
    });

    it('counts an outfit as a surprise for one very bold idea or for two milder ones', () => {
      const wear = (...worn: Array<[WardrobeItem, string]>) => ({ items: wardrobe, worn: worn.map(([{ id }, how]) => ({ itemId: id, how })) });
      expect(isAsBoldAs('surprise', wear([shirt, 'Wrap it like a robe']))).toBe(true);
      expect(isAsBoldAs('surprise', wear([CARDIGAN, 'Wear it back to front']))).toBe(false);
      expect(isAsBoldAs('surprise', wear([CARDIGAN, 'Wear it back to front'], [sweater, 'Gather it at one side']))).toBe(true);
      expect(isAsBoldAs('bold', wear([CARDIGAN, 'Wear it back to front']))).toBe(true);
    });
  });

  describe('only asks for what the piece can do', () => {
    const longSkirt = (details: Partial<WardrobeItem>) =>
      item('long skirt', 'Bottoms', { subCategory: 'Skirt', warmth: 'lightweight', fit: 'regular', silhouettes: ['maxi', 'a-line'], ...details });
    const shirt = (fit?: WardrobeItem['fit']) => item('shirt', 'Tops', { subCategory: 'Button-Ups', fit, silhouettes: ['long-sleeve', 'hip-length'] });
    const at = (name: string, ...wardrobe: WardrobeItem[]) => waysNamed(name, wardrobe, 'Temperature: 70°F').length;

    it('knots a skirt only when it is full', () => {
      const KNOTTED = 'a long skirt knotted at one side';
      expect(at(KNOTTED, longSkirt({}))).toBe(1);
      expect(at(KNOTTED, longSkirt({ silhouettes: ['maxi'] }))).toBe(0);
      expect(at(KNOTTED, longSkirt({ description: 'Skirt with slight slit' }))).toBe(0);
    });

    it('takes one arm out of a loose shirt only', () => {
      const ONE_ARM_OUT = 'one arm out of a shirt, sweater or coat';
      expect(at(ONE_ARM_OUT, shirt('relaxed'))).toBe(1);
      expect(at(ONE_ARM_OUT, shirt('tailored'))).toBe(0);
      expect(at(ONE_ARM_OUT, shirt())).toBe(0);
    });

    it('threads a scarf only through pants that have belt loops', () => {
      const scarf = item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight' });
      const pants = (details: Partial<WardrobeItem>) => item('pants', 'Bottoms', { subCategory: 'Pants', ...details });
      const THREADED = 'a scarf through the belt loops';
      expect(at(THREADED, scarf, pants({ title: 'Wide Trousers' }))).toBe(1);
      expect(at(THREADED, scarf, pants({ title: 'Bias Pants' }))).toBe(0);
      expect(at(THREADED, scarf, pants({ title: 'Canvas Trousers', description: 'Elastic waist' }))).toBe(0);
    });
  });

  describe('the steps for the person', () => {
    const shirt = item('shirt', 'Tops', { title: 'Shirt', subCategory: 'Button-Ups', fit: 'relaxed', silhouettes: ['long-sleeve', 'hip-length'] });
    const sweater = item('sweater', 'Tops', { title: 'Sweater', subCategory: 'Sweaters', fit: 'relaxed', silhouettes: ['turtleneck'], warmth: 'warm' });
    const scarf = item('silk scarf', 'Accessories', { title: 'Scarf', subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight' });
    const explain = (how: string, piece: WardrobeItem) => explainWorn([{ how, item: piece }])[0];

    it('follow an idea that needs them, for a piece that it suits', () => {
      expect(explain('Wear it as a halter top.', shirt)).toMatch(/^Shirt: Wear it as a halter top\. Keep your arms out of the sleeves/);
      expect(explain('Wear it as a halter top', TEE)).toBe('Item tee: Wear it as a halter top');
      expect(explain('Gather it at one side.', shirt)).toBe('Shirt: Gather it at one side.');
    });

    it.each([
      ['Wear it as a halter top with the sleeves knotted behind your neck', shirt, /behind your neck, tight enough/],
      ['Tie the sleeves around your hips so it hangs open over the pants', shirt, /^Shirt: [^.]*$/],
      ['Wear it diagonally, over one shoulder and under one arm', sweater, /lay it across your back/],
      ['Wear it over your shoulders on top of the hoodie', sweater, /^Sweater: [^.]*$/],
      ['Tie it as a sash in place of a belt', scarf, /band as wide as your hand/],
    ])('are not those of a similar idea: "%s"', (how, piece, expected) => {
      expect(explain(how, piece)).toMatch(expected);
    });

    it('are given once when two pieces show the idea together', () => {
      const belts = ['thin', 'wide'].map(id => ({ how: 'Cross it over the other belt', item: item(id, 'Accessories', { subCategory: 'Belt' }) }));
      const [first, second] = explainWorn(belts);
      expect(first).toContain('Buckle');
      expect(second).toBe('Item wide: Cross it over the other belt');
    });
  });

  it('puts a skirt over a coat only when the coat can stay on', () => {
    const skirt = item('full skirt', 'Bottoms', { title: 'Skirt with Elastic Waist', subCategory: 'Skirt', silhouettes: ['maxi', 'a-line'] });
    const coat = item('coat', 'Outerwear', { subCategory: 'Coat', warmth: 'warm', fit: 'slim', silhouettes: ['long'] });
    const GOWN = 'a skirt over a coat';
    expect(waysNamed(GOWN, [skirt, coat], 'A winter market. Temperature: 25°F')).toHaveLength(1);
    expect(waysNamed(GOWN, [skirt, coat], 'Dinner with friends. Temperature: 25°F')).toEqual([]);
  });

  it('never ties or buttons a polo as if it opened all the way', () => {
    const polo = item('polo', 'Tops', { title: 'Polo sweater', subCategory: 'Sweaters', silhouettes: ['collared', 'long-sleeve', 'hip-length'] });
    expect(waysNamed('a shirt as a halter', [polo], 'Temperature: 80°F')).toEqual([]);
  });

  it.each(OTHER_WAYS.map(way => [way.how, way] as const))('recognizes "%s" when it was shown', (how, way) => {
    expect(OTHER_WAYS.filter(({ seenAs }) => seenAs.test(how)).map(({ seenAs }) => seenAs)).toContain(way.seenAs);
    const mistakenFor = OTHER_WAYS.filter(({ name, seenAs }) => name !== way.name && seenAs.test(how));
    expect(mistakenFor.map(other => other.how)).toEqual([]);
  });

  it.each([
    ['Wear it back-to-front over the slim top.', 'back to front'],
    ['Drape it over the coat’s shoulders and knot its sleeves in front', 'over the shoulders'],
    ['Wear it over the white button-up, leaving the collar and sleeves visible.', 'over a shirt'],
    ['Wear it on top of the ribbed long-sleeve top, like a lace vest.', 'like a vest'],
    ['Button it under your arms and tie the sleeves in a bow at the front.', 'strapless top'],
  ])('recognizes it in the words of the AI: "%s"', (shown, idea) => {
    expect(OTHER_WAYS.filter(({ seenAs }) => seenAs.test(shown)).map(({ how }) => how)).toContainEqual(expect.stringContaining(idea));
  });

  it('ties a scarf only where it is long enough to go around', () => {
    const scarf = (size: string) =>
      item('silk scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight', description: `Measures ${size}.` });
    const SASH = expect.objectContaining({ how: expect.stringContaining('sash') });
    expect(waysFor([scarf('50cm x 50cm (20" x 20")')])).not.toContainEqual(SASH);
    expect(waysFor([scarf('90 x 90 cm')])).toContainEqual(SASH);
  });

  it('ties a light coat at the waist over pants that are not wide, and only when it is not needed for warmth', () => {
    const trench = item('trench', 'Outerwear', { subCategory: 'Trench', warmth: 'lightweight', silhouettes: ['long'] });
    const TIED = 'a shirt or coat tied around the waist';
    expect(waysNamed(TIED, [trench, NARROW_PANTS], 'Temperature: 65°F')).toMatchObject([{ pieces: [{ item: trench, goesWith: [NARROW_PANTS] }] }]);
    expect(waysNamed(TIED, [trench, NARROW_PANTS], 'Temperature: 45°F')).toEqual([]);
    expect(waysNamed(TIED, [trench, WIDE_PANTS], 'Temperature: 65°F')).toEqual([]);
  });

  it('tucks wide pants into tall laced boots only', () => {
    const laced = item('laced', 'Shoes', { title: 'Black Combat Boots', subCategory: 'Boots', silhouettes: ['mid-calf'] });
    const canvasPants = item('canvas pants', 'Bottoms', { subCategory: 'Pants', silhouettes: ['wide-leg'] });
    const TUCKED = 'wide pants tucked into boots';
    expect(waysNamed(TUCKED, [canvasPants, laced])).toMatchObject([{ pieces: [{ item: canvasPants, goesWith: [laced] }] }]);
    expect(waysNamed(TUCKED, [canvasPants, { ...laced, title: 'Black Chelsea Boots' }])).toEqual([]);
  });

  it('pulls a skirt up as a dress only when its waist stretches, and without a slit, which would open too high', () => {
    const top = item('top', 'Tops', { fit: 'slim', silhouettes: ['long-sleeve'] });
    const DRESS = 'a skirt as a strapless top or dress';
    expect(waysNamed(DRESS, [{ ...LONG_SKIRT, title: 'Stretch Skirt' }, top])).toHaveLength(1);
    expect(waysNamed(DRESS, [LONG_SKIRT, top])).toEqual([]);
    expect(waysNamed(DRESS, [{ ...LONG_SKIRT, title: 'Stretch Skirt with Slit' }, top])).toEqual([]);
  });

  it('ties a shirt as a halter only in the heat, and only when it has sleeves to tie', () => {
    const shirt = item('shirt', 'Tops', { subCategory: 'Button-Ups', silhouettes: ['long-sleeve', 'hip-length'] });
    const HALTER = 'a shirt as a halter';
    expect(waysNamed(HALTER, [shirt], 'Temperature: 80°F')).toHaveLength(1);
    expect(waysNamed(HALTER, [shirt], 'Temperature: 60°F')).toEqual([]);
    expect(waysNamed(HALTER, [{ ...shirt, silhouettes: ['short-sleeve', 'hip-length'] }], 'Temperature: 80°F')).toEqual([]);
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

  it('puts a belt over a coat only for a cold plan outdoors, and never over a puffer', () => {
    const belts = ['thin', 'wide'].map(id => item(id, 'Accessories', { subCategory: 'Belt' }));
    const coat = item('coat', 'Outerwear', { title: 'Wool Coat', subCategory: 'Coat', warmth: 'warm', fit: 'slim', silhouettes: ['long'] });
    const OVER_THE_COAT = expect.stringContaining('over the closed');
    const waysToBelt = (outerwear: WardrobeItem, plan: string) =>
      Array.from({ length: 20 }, () => waysNamed('two crossed belts', [...belts, outerwear], `${plan}. Temperature: 25°F`)[0]?.how);
    expect(waysToBelt(coat, 'A winter market')).toContainEqual(OVER_THE_COAT);
    expect(waysToBelt({ ...coat, title: 'Long Puffer' }, 'A winter market')).not.toContainEqual(OVER_THE_COAT);
    expect(waysToBelt(coat, 'Dinner with friends')).not.toContainEqual(OVER_THE_COAT);
  });

  it('puts a jacket over a blazer only when the jacket is the shorter one and roomy', () => {
    const blazer = item('blazer', 'Outerwear', { subCategory: 'Blazer', colors: ['purple'], fabrics: ['leather'], silhouettes: ['hip-length', 'lapel'] });
    const jacket = (length: 'cropped' | 'hip-length', fit: WardrobeItem['fit'] = 'oversized') =>
      item('jacket', 'Outerwear', { subCategory: 'Jacket', colors: ['black'], fit, silhouettes: [length] });
    const OVER_BLAZER = 'a short jacket over a longer blazer';
    expect(waysNamed(OVER_BLAZER, [blazer, jacket('cropped')])).toMatchObject([{ isCombination: true, pieces: [{ goesWith: [blazer] }] }]);
    expect(waysNamed(OVER_BLAZER, [blazer, jacket('hip-length')])).toEqual([]);
    expect(waysNamed(OVER_BLAZER, [blazer, jacket('cropped', 'regular')])).toEqual([]);
  });

  it('repeats a color at both ends only when the shoes have a shade of it', () => {
    const top = item('top', 'Tops', { colors: ['eggplant'] });
    const shoes = (color: 'purple' | 'black') => item('shoes', 'Shoes', { colors: [color] });
    expect(waysFor([top, shoes('purple')])).toMatchObject([{ isCombination: true }]);
    expect(waysFor([top, shoes('black')])).toEqual([]);
  });

  it('leaves two dark colors out for a person who only likes to wear black', () => {
    const wardrobe = [item('dark top', 'Tops', { colors: ['eggplant'] }), item('dark skirt', 'Bottoms', { colors: ['navy'] })];
    const waysOf = (onlyLikesBlack: boolean) => findWaysToWear({ wardrobe, selectedItems: [], seenOutfits: [], onlyLikesBlack, boldness: 'surprise' });
    expect(waysOf(false)).toHaveLength(1);
    expect(waysOf(true)).toEqual([]);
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
      wardrobe: WARDROBE, prompt, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits, seenOutfits: [], onlyLikesBlack: false,
    };
    return OUTFIT_GENERATORS.stylist.makeOutfits(brief);
  };
  const prompts = (): string[] => fakeCreateCompletion.mock.calls.map(([call]) => call.messages[1].content);
  const outfit = { items: [1, 4, 7], reason: 'It works.', tips: [{ about: [7], tip: 'Roll the cuffs.' }] };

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
    ['Surprise (things you would not have put together yourself)', 'Build outfit 1 and outfit 2 around'],
    ['Bold (unusual pairings and statement pieces)', 'Build outfit 1 and outfit 2 around'],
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

  it('leave out an outfit whose idea the piece cannot do, when there are others', async () => {
    const pinned = { ...outfit, items: [1, 8, 3, 7], worn: [{ item: 8, how: 'Pin it up at one hip, so that the pants show' }] };
    queueAIResponse({ outfits: [pinned, { ...outfit, items: [1, 4, 7] }] });
    queueAIResponse({ outfits: [] });
    const { outfits } = await makeOutfits('Boldness: Bold');
    expect(outfits.map(({ worn }) => worn)).toEqual([[]]);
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

  it('come without tips that say something else about the piece, or that mention one that is not in the outfit', async () => {
    const tips = [
      { about: [2], tip: 'Wear the cardigan open.' },
      { about: [3], tip: 'Let the long sleeves show.' },
      { about: [4, 7], tip: 'Let the hems fall over the boots.' },
    ];
    queueAIResponse({ outfits: [{ ...outfit, tips, worn: [{ item: 2, how: 'Wear it back to front' }] }] });
    const { outfits } = await makeOutfits('Boldness: Surprise');

    expect(outfits[0].tips).toEqual(['Black Cardigan: Wear it back to front', 'Let the hems fall over the boots.']);
  });

  it.each([
    ['the piece on top', 'Wear it back to front', ['Black Cardigan: Wear it back to front', `Layers, from the inside out: ${WARDROBE[0].title}, then Black Cardigan.`]],
    ['a piece with its cuffs folded back', 'Fold its cuffs back over the sleeves', ['Black Cardigan: Fold its cuffs back over the sleeves', `Layers, from the inside out: ${WARDROBE[0].title}, then Black Cardigan.`]],
    ['a piece turned into something else', 'Wear it as a little cape', ['Black Cardigan: Wear it as a little cape']],
    ['a piece that is only tied on', 'Tie it around your waist by its sleeves', ['Black Cardigan: Tie it around your waist by its sleeves']],
  ])('name every layer in order, for %s', async (_name, how, tips) => {
    queueAIResponse({ outfits: [{ ...outfit, tips: [], worn: [{ item: 2, how }], layers: [1, 2] }] });
    const { outfits } = await makeOutfits('Boldness: Surprise');
    expect(outfits[0].tips).toEqual(tips);
  });

  it('put a layer in the outfit that the AI planned and left out of the items', async () => {
    queueAIResponse({ outfits: [{ ...outfit, layers: [1, 2] }] });
    const { outfits } = await makeOutfits('Boldness: Surprise');
    expect(outfits[0].items).toContain(CARDIGAN);
  });
});
