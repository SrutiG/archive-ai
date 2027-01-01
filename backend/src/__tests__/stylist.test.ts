import request from 'supertest';
import * as db from '../database';
import { app } from '../app';
import type { OutfitComparison, OutfitFeedback, UserProfile, WardrobeItem } from '../domain';
import { prepareBrief } from '../services/outfitGeneration';
import { OUTFIT_GENERATORS, type OutfitBrief } from '../services/outfitGenerators';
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
  item('tote', 'Bags', { measurements: { size: 'Large' } }),
  item('clutch', 'Bags'),
  item('dress', 'Dresses'),
  item('coat', 'Outerwear'),
  item('beanie', 'Accessories', { subCategory: 'Beanie' }),
  item('earmuffs', 'Accessories', { subCategory: 'Earmuffs' }),
  item('wool scarf', 'Accessories', { subCategory: 'Scarf' }),
  item('silk scarf', 'Accessories', { subCategory: 'Scarf' }),
  item('gloves', 'Accessories', { subCategory: 'Gloves' }),
  item('mittens', 'Accessories', { subCategory: 'Gloves' }),
];
const [TEE, BLOUSE, JEANS, SKIRT, BOOTS, HEELS, TOTE, CLUTCH, DRESS, COAT, BEANIE, EARMUFFS, WOOL_SCARF, SILK_SCARF, GLOVES, MITTENS] =
  WARDROBE.map((_, index) => index + 1);

const answer = (...outfits: number[][]) => ({
  outfits: outfits.map(items => ({ items, reason: 'It works.', tips: [] })),
});

const style = async (...outfits: number[][]) => styleWith({}, ...outfits);
const EMPTY_BRIEF: OutfitBrief = {
  wardrobe: WARDROBE, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits: [], seenOutfits: [], onlyLikesBlack: false,
};
const styleWith = async (details: Partial<OutfitBrief>, ...outfits: number[][]) => {
  queueAIResponse(answer(...outfits));
  const styled = await OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, ...details });
  return styled.outfits.map(outfit => outfit.items.map(({ id }) => id));
};
const lastPrompt = (): string => fakeCreateCompletion.mock.calls[0][0].messages[1].content;

beforeEach(() => {
  process.env.OPENAI_API_KEY = 'test';
});

afterEach(() => {
  resetFakeAI();
  delete process.env.OPENAI_API_KEY;
});

let auth: TestAuth;

beforeAll(async () => {
  await db.initializeSchema();
  auth = await startTestAuth();
});

afterAll(async () => {
  await auth.close();
  await db.closeDatabase();
});

describe('the order of the layers in the tips', () => {
  const tipsFor = async (items: number[], layers: number[]) => {
    queueAIResponse({ outfits: [{ items, layers, reason: 'It works.', tips: [] }] });
    const { outfits } = await OUTFIT_GENERATORS.stylist.makeOutfits(EMPTY_BRIEF);
    return outfits[0].tips;
  };

  it('names every top and the coat', async () => {
    const upperBody = [TEE, BLOUSE, COAT];
    expect(await tipsFor([...upperBody, JEANS, BOOTS], upperBody)).toEqual([
      'Layers, from the inside out: Item tee, then Item blouse, then Item coat.',
    ]);
  });

  it('goes without saying for one top under a coat', async () => {
    expect(await tipsFor([TEE, COAT, JEANS, BOOTS], [TEE, COAT])).toEqual([]);
  });

  it('is left out when the AI forgot a top', async () => {
    expect(await tipsFor([TEE, BLOUSE, DRESS, COAT, BOOTS], [DRESS, TEE, COAT])).toEqual([]);
  });
});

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
    ['has two things on the head', [TEE, JEANS, BOOTS, BEANIE, EARMUFFS]],
    ['has two scarves', [TEE, JEANS, BOOTS, WOOL_SCARF, SILK_SCARF]],
    ['has two pairs of gloves', [TEE, JEANS, BOOTS, GLOVES, MITTENS]],
    ['uses a number that is not in the wardrobe', [TEE, JEANS, BOOTS, 99]],
    ['uses number zero', [0, TEE, JEANS, BOOTS]],
  ])('drops an outfit that %s', async (_problem, outfit) => {
    expect(await style(outfit, [DRESS, HEELS])).toEqual([['dress', 'heels']]);
  });

  it('keeps a beanie, a scarf and gloves worn together', async () => {
    const outfit = [TEE, JEANS, BOOTS, COAT, BEANIE, WOOL_SCARF, GLOVES];
    expect(await style(outfit)).toEqual([['tee', 'jeans', 'boots', 'coat', 'beanie', 'wool scarf', 'gloves']]);
  });

  it('drops outfits that change only the shoes or were shown lately', async () => {
    const recentOutfits = [['blouse', 'skirt', 'heels']];
    const styled = await styleWith({ recentOutfits }, [TEE, JEANS, BOOTS], [TEE, JEANS, HEELS], [BLOUSE, SKIRT, BOOTS]);
    expect(styled).toEqual([['tee', 'jeans', 'boots']]);
  });

  it('compares outfits without the pieces that the user picked for all of them', async () => {
    const picked = { selectedItems: WARDROBE.filter(({ id }) => ['skirt', 'coat'].includes(id)) };
    const outfits = [[TEE, SKIRT, COAT, BOOTS], [BLOUSE, SKIRT, COAT, BOOTS], [TEE, SKIRT, COAT, HEELS]];
    expect(await styleWith(picked, ...outfits)).toEqual([
      ['tee', 'skirt', 'coat', 'boots'],
      ['blouse', 'skirt', 'coat', 'boots'],
    ]);
  });

  it('shows one outfit when the user picked all of its clothes', async () => {
    const picked = { selectedItems: WARDROBE.filter(({ id }) => ['tee', 'skirt'].includes(id)) };
    expect(await styleWith(picked, [TEE, SKIRT, BOOTS], [TEE, SKIRT, HEELS])).toHaveLength(1);
  });

  it('shows a repeat when there is nothing else', async () => {
    expect(await styleWith({ recentOutfits: [['tee', 'jeans', 'boots']] }, [TEE, JEANS, BOOTS])).toHaveLength(1);
  });

  it('fills up a short set with outfits that change one piece of a recent one, after the new ones', async () => {
    const recentOutfits = [['tee', 'coat', 'jeans', 'boots']];
    const styled = await styleWith({ recentOutfits }, [BLOUSE, COAT, JEANS, BOOTS, TEE], [TEE, COAT, JEANS, HEELS], [DRESS, HEELS]);
    expect(styled).toEqual([['dress', 'heels'], ['blouse', 'coat', 'jeans', 'boots', 'tee']]);
  });

  it('does not fill up a short set with clothes that the user disliked', async () => {
    const recentOutfits = [['tee', 'coat', 'jeans', 'boots']];
    const feedback: OutfitFeedback[] = [
      { id: '1', itemIds: ['blouse', 'coat', 'jeans', 'tee'], itemTitles: [], type: 'dislike', createdAt: '2026-01-01T00:00:00Z' },
    ];
    const styled = await styleWith({ recentOutfits, feedback }, [BLOUSE, COAT, JEANS, BOOTS, TEE], [DRESS, HEELS]);
    expect(styled).toEqual([['dress', 'heels']]);
  });

  it('drops a skort over pants, unless the user picked both', async () => {
    const skort = item('skirt', 'Bottoms', { subCategory: 'Skirt', description: 'A pleated skort' });
    const wardrobe = WARDROBE.map(piece => (piece.id === 'skirt' ? skort : piece));
    const overJeans = [TEE, SKIRT, JEANS, BOOTS];
    expect(await styleWith({ wardrobe }, overJeans, [DRESS, HEELS])).toEqual([['dress', 'heels']]);
    const picked = wardrobe.filter(({ id }) => id === 'skirt' || id === 'jeans');
    expect(await styleWith({ wardrobe, selectedItems: picked }, overJeans)).toHaveLength(1);
  });

  it.each([
    ['how to wear a piece', { worn: [{ item: SKIRT, how: 'Wear it over the full-length pants' }], reason: 'It works.' }],
    ['the reason', { worn: [], reason: 'The skirt over flared trousers makes a two-level hem.' }],
  ])('drops an outfit when %s names pants that are not in it', async (_place, notes) => {
    const skirt = item('skirt', 'Bottoms', { subCategory: 'Skirt' });
    const wardrobe = WARDROBE.map(piece => (piece.id === 'skirt' ? skirt : piece));
    const styleSkirtWith = async (...bottoms: number[]) => {
      const layered = { ...notes, items: [TEE, SKIRT, ...bottoms, BOOTS], tips: [] };
      const plain = { items: [DRESS, HEELS], reason: 'It works.', tips: [] };
      queueAIResponse({ outfits: [layered, plain] });
      const { outfits } = await OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, wardrobe });
      return outfits.map(({ items }) => items.map(({ id }) => id));
    };
    expect(await styleSkirtWith()).toEqual([['dress', 'heels']]);
    expect(await styleSkirtWith(JEANS)).toContainEqual(['tee', 'skirt', 'jeans', 'boots']);
  });

  it('drops an outfit with a belt over a coat that will come off', async () => {
    const wardrobe = [...WARDROBE, item('belt', 'Accessories', { subCategory: 'Belt' })];
    const styleBeltFor = async (prompt: string) => {
      const belted = { items: [TEE, JEANS, BOOTS, COAT, wardrobe.length], worn: [{ item: wardrobe.length, how: 'Buckle it over the closed coat' }], reason: 'It works.', tips: [] };
      queueAIResponse({ fahrenheit: 40, outfits: [belted, { items: [DRESS, HEELS, COAT], reason: 'It works.', tips: [] }] });
      const { outfits } = await OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, wardrobe, prompt });
      return outfits.map(({ items }) => items.some(({ id }) => id === 'belt'));
    };
    expect(await styleBeltFor('A winter market')).toContain(true);
    expect(await styleBeltFor('Dinner with friends')).not.toContain(true);
  });

  it('drops outfits without the items the user selected', async () => {
    const styled = await styleWith({ selectedItems: [WARDROBE[SKIRT - 1]] }, [TEE, JEANS, BOOTS], [TEE, SKIRT, BOOTS]);
    expect(styled).toEqual([['tee', 'skirt', 'boots']]);
  });

  it('asks once more to fill up the set, and names every outfit it already tried', async () => {
    const recentOutfits = [['blouse', 'skirt', 'heels']];
    queueAIResponse(answer([TEE, JEANS, BOOTS], [BLOUSE, SKIRT, BOOTS]));
    const styled = await styleWith({ recentOutfits }, [DRESS, HEELS]);
    expect(styled).toEqual([['tee', 'jeans', 'boots'], ['dress', 'heels']]);
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(2);
    expect(fakeCreateCompletion.mock.calls[1][0].messages[1].content).toContain('# Recent outfits, not to be repeated\n1, 3, 5\n2, 4, 5\n2, 4, 6\n');
  });

  it('asks only once when the first answer fills the set', async () => {
    const styled = await style([TEE, JEANS, BOOTS], [BLOUSE, SKIRT, BOOTS], [DRESS, HEELS], [TEE, SKIRT, HEELS], [BLOUSE, JEANS, HEELS]);
    expect(styled).toHaveLength(5);
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(1);
  });

  it('keeps the first outfits when the second try fails', async () => {
    expect(await style([TEE, JEANS, BOOTS])).toEqual([['tee', 'jeans', 'boots']]);
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(2);
  });

  it('reports a failure when no outfit is usable', async () => {
    await expect(style([TEE])).rejects.toMatchObject({ code: 'bad_response' });
  });
});

describe('layers in the cold', () => {
  const layered = [
    ...WARDROBE,
    item('sweater', 'Tops', { warmth: 'warm' }),
    item('fleece', 'Outerwear', { warmth: 'medium' }),
  ];
  const [SWEATER, FLEECE] = [WARDROBE.length + 1, WARDROBE.length + 2];
  const twoLayers = [TEE, JEANS, BOOTS, COAT];
  const threeLayers = [BLOUSE, SWEATER, SKIRT, BOOTS, COAT];
  const fourLayers = [TEE, SWEATER, FLEECE, COAT, SKIRT, HEELS];

  const countAt = async (fahrenheit: number | null, ...outfits: number[][]) => {
    queueAIResponse({ fahrenheit, ...answer(...outfits) });
    const { outfits: shown } = await OUTFIT_GENERATORS.stylist.makeOutfits({
      wardrobe: layered, selectedItems: [], tastePicks: [], styleRules: [], savedOutfits: [], feedback: [], comparisons: [], recentOutfits: [], seenOutfits: [], onlyLikesBlack: false,
    });
    return shown.map(({ items }) => items.filter(({ category }) => ['Tops', 'Outerwear'].includes(category)).length);
  };

  it.each([
    [-20, [4]],
    [9, [4]],
    [10, [3, 4]],
    [32, [3, 4]],
    [33, [3, 4]],
    [51, [2, 3, 4]],
    [null, [2, 3, 4]],
  ])('at %s°F keeps outfits with %j layers', async (fahrenheit, kept) => {
    expect(await countAt(fahrenheit, twoLayers, threeLayers, fourLayers)).toEqual(kept);
  });

  it('shows the lighter outfits when no other can be made', async () => {
    expect(await countAt(-20, twoLayers)).toEqual([2]);
  });
});

describe('hair tips', () => {
  const HEADING = '# Their hair';
  const briefFor = async (profile: UserProfile) => {
    const user = await createTestUser();
    await db.upsertProfile(user.id, profile);
    // Not read from the database, which may return items of the same date in any order
    const brief = await prepareBrief(user.id, WARDROBE, {});
    await cleanupTestUser(user.id);
    return brief;
  };
  const styleOne = async (brief: OutfitBrief, hairTip: string | null) => {
    queueAIResponse({ outfits: [{ items: [1, 3, 5], reason: 'It works.', tips: [], hairstyle: hairTip && 'low bun', hairTip }] });
    return (await OUTFIT_GENERATORS.stylist.makeOutfits(brief)).outfits[0];
  };

  it('are based on what the profile says, and are kept apart from the other tips', async () => {
    const brief = await briefFor({
      hairColor: 'Black', hairTexture: 'Curly 3B', hairTime: 'Up to 10 minutes', hairNotes: ['Gets frizzy', 'never flat'],
    });
    const outfit = await styleOne(brief, 'Twist your curls at the nape. ');

    expect(lastPrompt()).toContain(
      `${HEADING}\nblack, curly (type 3B)\nTime they want to spend on it: up to 10 minutes\nWhat they say about it: Gets frizzy, never flat\n`
    );
    expect(outfit).toMatchObject({ tips: [], hairTip: 'Low bun: Twist your curls at the nape.' });
  });

  it('offer only hairstyles that suit the length and the time', async () => {
    await styleOne(await briefFor({ hairTexture: 'Curly', hairTime: 'As little as possible' }), 'Pin one side back.');
    const [, offered] = lastPrompt().split('# Hairstyles');
    expect(offered).toContain('low side ponytail');
    expect(offered).not.toContain('two low puffs');

    resetFakeAI();
    await styleOne(await briefFor({ hairLength: 'Very short' }), 'Pin one side back.');
    const [, offeredForShortHair] = lastPrompt().split('# Hairstyles');
    expect(offeredForShortHair).toContain('one side pinned back');
    expect(offeredForShortHair).not.toContain('low bun');
  });

  it.each([['nothing', {}], ['only the color', { hairColor: 'Black' }]])('are not asked for when the profile has %s', async (_name, profile) => {
    const outfit = await styleOne(await briefFor(profile), null);
    expect(lastPrompt()).not.toContain(HEADING);
    expect(outfit.hairTip).toBeUndefined();
  });
});

describe('clothes for the heat', () => {
  const hotWardrobe = [
    item('tank', 'Tops', { warmth: 'lightweight' }),
    item('cotton tee', 'Tops', { warmth: 'lightweight' }),
    item('linen shorts', 'Bottoms', { subCategory: 'Shorts', warmth: 'lightweight', fabrics: ['linen'] }),
    item('linen pants', 'Bottoms', { subCategory: 'Pants', warmth: 'lightweight', fabrics: ['linen'] }),
    // Marked for all seasons, as in a real wardrobe
    item('wool trousers', 'Bottoms', { subCategory: 'Pants', warmth: 'medium', fabrics: ['wool'], seasons: ['all-season'] }),
    item('leather blazer', 'Outerwear', { subCategory: 'Blazer', warmth: 'medium', fabrics: ['leather'] }),
    item('linen vest', 'Outerwear', { subCategory: 'Vest', warmth: 'lightweight', fabrics: ['linen'] }),
    item('sandals', 'Shoes', { subCategory: 'Sandals', fabrics: ['leather'] }),
    item('ankle boots', 'Shoes', { subCategory: 'Boots' }),
  ];
  const [TANK, COTTON_TEE, SHORTS, LINEN_PANTS, WOOL_TROUSERS, BLAZER, VEST, SANDALS, ANKLE_BOOTS] = hotWardrobe.map((_, index) => index + 1);
  const cool = [TANK, SHORTS, SANDALS];

  const shownAt = async (fahrenheit: number, outfits: number[][], selectedItems: WardrobeItem[] = []) => {
    queueAIResponse({ fahrenheit, ...answer(...outfits) });
    const { outfits: shown } = await OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, wardrobe: hotWardrobe, selectedItems });
    return shown.map(({ items }) => items.map(({ id }) => hotWardrobe.findIndex(owned => owned.id === id) + 1));
  };

  it.each([
    ['a blazer', [COTTON_TEE, LINEN_PANTS, BLAZER, SANDALS]],
    ['a top over another', [TANK, COTTON_TEE, LINEN_PANTS, SANDALS]],
    ['a vest over a top', [COTTON_TEE, LINEN_PANTS, VEST, SANDALS]],
    ['wool trousers', [COTTON_TEE, WOOL_TROUSERS, SANDALS]],
    ['boots', [COTTON_TEE, LINEN_PANTS, ANKLE_BOOTS]],
  ])('at 110°F never shows %s', async (_, tooWarm) => {
    expect(await shownAt(110, [tooWarm, cool])).toEqual([cool]);
  });

  it('at 110°F shows one light layer with shorts or airy pants', async () => {
    const inPants = [COTTON_TEE, LINEN_PANTS, SANDALS];
    expect(await shownAt(110, [cool, inPants])).toEqual([cool, inPants]);
  });

  it('allows a light layer at 85°F, but no wool or leather', async () => {
    const layered = [COTTON_TEE, LINEN_PANTS, VEST, SANDALS];
    expect(await shownAt(85, [layered, [TANK, WOOL_TROUSERS, SANDALS], [TANK, SHORTS, BLAZER, SANDALS]])).toEqual([layered]);
  });

  it('keeps a warm piece that the person picked, with one top', async () => {
    const withBlazer = [TANK, SHORTS, BLAZER, SANDALS];
    const withTwoTops = [TANK, COTTON_TEE, LINEN_PANTS, BLAZER, SANDALS];
    expect(await shownAt(110, [withBlazer, withTwoTops], [hotWardrobe[BLAZER - 1]])).toEqual([withBlazer]);
  });

  const offeredFor = async (prompt: string, wardrobe = hotWardrobe, selectedItemIds: string[] = []) =>
    (await prepareBrief('nobody', wardrobe, { prompt, selectedItemIds })).wardrobe.map(({ id }) => id);

  it.each(['Temperature: 110°F', 'Temperature: 38°C'])('at "%s" does not offer the AI warm pieces', async prompt => {
    expect(await offeredFor(prompt)).toEqual(['tank', 'cotton tee', 'linen shorts', 'linen pants', 'sandals']);
    expect(await offeredFor(prompt, hotWardrobe, ['leather blazer'])).toContain('leather blazer');
  });

  it('offers everything on a mild day, and when the plan may be away from the heat at home', async () => {
    const all = hotWardrobe.map(({ id }) => id);
    expect(await offeredFor('Temperature: 70°F')).toEqual(all);
    expect(await offeredFor('Ski trip. Temperature: 110°F at home')).toEqual(all);
  });

  it.each([
    ['Temperature: 110°F at home', true],
    ['Temperature: 30°C', true],
    ['It is a scorcher', true],
    ['Temperature: 70°F', false],
  ])('for "%s", tells the AI how to dress for the heat: %s', async (prompt, isTold) => {
    await styleWith({ prompt }, [TEE, JEANS, BOOTS]);
    expect(lastPrompt().includes('# In hot weather')).toBe(isTold);
  });

  it('offers the warm pants of a person who has no others', async () => {
    const wardrobe = hotWardrobe.filter(({ id }) => id !== 'linen shorts' && id !== 'linen pants');
    expect(await offeredFor('Temperature: 110°F', wardrobe)).toEqual(['tank', 'cotton tee', 'wool trousers', 'sandals']);
  });
});

describe('style rules', () => {
  const rule = (text: string, neverTogether?: [string[], string[]]) =>
    ({ id: text, text, neverTogether, createdAt: '2026-01-01T00:00:00Z' });

  it('never shows an outfit that breaks a rule, even as a repeat', async () => {
    const styleRules = [rule('No boots with jeans', [['jeans'], ['boots', 'gone']])];
    const styled = await styleWith({ styleRules }, [TEE, JEANS, BOOTS], [BLOUSE, JEANS, HEELS]);
    expect(styled).toEqual([['blouse', 'jeans', 'heels']]);

    resetFakeAI();
    await expect(styleWith({ styleRules }, [TEE, JEANS, BOOTS])).rejects.toMatchObject({ code: 'bad_response' });
  });

  describe('takes off jewelry that breaks a rule', () => {
    const cuff = item('cuff', 'Jewelry', { title: 'Neck Cuff' });
    const wardrobe = [...WARDROBE, cuff];
    const styleRules = [rule('No cuff with the blouse', [['cuff'], ['blouse']])];
    const outfit = { items: [BLOUSE, JEANS, HEELS, wardrobe.length], reason: 'It works.', tips: [] };
    const makeOutfits = (suggested: object, brief: Partial<OutfitBrief> = {}) => {
      queueAIResponse({ outfits: [suggested] });
      queueAIResponse({ outfits: [] });
      return OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, wardrobe, styleRules, ...brief });
    };

    it('and the tips about it, but keeps the outfit', async () => {
      const tips = [{ about: [wardrobe.length], tip: 'Turn the cuff to the front.' }, { about: [JEANS], tip: 'Roll the hem.' }];
      const { outfits: [shown] } = await makeOutfits({ ...outfit, tips });
      expect(shown.items.map(({ id }) => id)).toEqual(['blouse', 'jeans', 'heels']);
      expect(shown.tips).toEqual(['Roll the hem.']);
    });

    it('but turns the outfit down when it is about the jewelry', async () => {
      await expect(makeOutfits({ ...outfit, reason: 'The cuff is the point.' })).rejects.toMatchObject({ code: 'bad_response' });
    });
  });

  it('leaves out tips to wear the coat open when it freezes', async () => {
    const tips = ['Leave the coat open to show the tee.', 'Keep the coat open indoors.', 'Roll the hem.'];
    const showTips = async (fahrenheit: number) => {
      const outfit = { items: [TEE, JEANS, BOOTS], reason: 'It works.', tips: tips.map(tip => ({ about: [JEANS], tip })) };
      queueAIResponse({ fahrenheit, outfits: [outfit] });
      queueAIResponse({ fahrenheit, outfits: [] });
      return (await OUTFIT_GENERATORS.stylist.makeOutfits({ ...EMPTY_BRIEF, wardrobe: WARDROBE })).outfits[0].tips;
    };
    expect(await showTips(32)).toEqual(tips.slice(1));
    expect(await showTips(40)).toEqual(tips);
  });

  it('allows one item of a group that may not be combined', async () => {
    const styleRules = [rule('Never two tops', [['tee', 'blouse'], ['tee', 'blouse']])];
    const styled = await styleWith({ styleRules }, [TEE, BLOUSE, JEANS, BOOTS], [DRESS, TEE, HEELS]);
    expect(styled).toEqual([['dress', 'tee', 'heels']]);
  });

  it('gives way to items the user selected together', async () => {
    const styleRules = [rule('No boots with jeans', [['jeans'], ['boots']])];
    const selectedItems = [WARDROBE[JEANS - 1], WARDROBE[BOOTS - 1]];
    expect(await styleWith({ styleRules, selectedItems }, [TEE, JEANS, BOOTS])).toHaveLength(1);
    expect(lastPrompt()).not.toContain('No boots with jeans');
  });

  it('tells the AI every rule', async () => {
    const styleRules = [rule('No heels at family lunches'), rule('No boots with jeans', [['jeans'], ['boots']])];
    await styleWith({ styleRules }, [TEE, JEANS, HEELS]);
    expect(lastPrompt()).toContain('# Their rules, to follow whenever they apply\nNo heels at family lunches\nNo boots with jeans (never 3 with 5)\n');
  });
});

describe('what the AI is told', () => {
  it('includes what they wrote about two outfits side by side', async () => {
    const compared = (id: string, details: Partial<OutfitComparison>): OutfitComparison => ({
      id, prompt: 'Picnic', createdAt: '2026-01-01T00:00:00Z',
      leftStrategy: 'stylist', leftOutfits: [['tee', 'jeans', 'boots']], rightStrategy: 'other', rightOutfits: [['dress', 'heels', 'gone']],
      ...details,
    });
    const comparisons = [
      compared('older', { choice: 'tie', notes: 'Both\nare fine' }),
      compared('newer', { choice: 'right', notes: 'A has bulky shoes' }),
      compared('no-note', { choice: 'left' }),
      compared('unjudged', {}),
    ];
    await styleWith({ comparisons }, [TEE, JEANS, BOOTS]);
    expect(lastPrompt()).toContain(
      'side by side, newest first\n' +
        'A: 1, 3, 5 | B: 9, 6 | for "Picnic" | B is better: A has bulky shoes\n' +
        'A: 1, 3, 5 | B: 9, 6 | for "Picnic" | About the same: Both are fine\n\n'
    );
  });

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
    expect(prompt).toContain('7. Item tote | Bags | size: Large');
    expect(prompt).toContain('2. Item blouse | Tops | warmth: lightweight | see-through: sheer | notes: Do not pair with collared jackets');
    expect(prompt).toContain('# Outfits they saved\n1, 4\n');
    expect(prompt).toContain('newest first\nDisliked 1, 3 for "Club": Too plain\n\n');
    expect(prompt).toContain('Mostly black');
    expect(prompt).toContain('# Request\nFamily lunch');
    expect(prompt).not.toContain('Recent outfits');
  });
});

describe('the clothes in their style', () => {
  const HEADING = '# Clothes and shoes in their style\n';
  const wardrobe = [
    item('plain-tee', 'Tops', { styleTags: ['minimalist'] }),
    item('draped-pants', 'Bottoms', { styleTags: ['edgy'] }),
    item('boots', 'Shoes', { styleTags: ['edgy', 'modern'] }),
    item('sharp-joggers', 'Bottoms', { styleTags: ['athleisure', 'modern'] }),
    item('spike-necklace', 'Jewelry', { styleTags: ['edgy'] }),
    item('stilettos', 'Shoes', { styleTags: ['edgy'], comfort: 'few-minutes' }),
  ];

  it.each([
    ['their styles, without sporty pieces, jewelry and shoes that hurt', ['Edgy', 'Athleisure'], '2, 3.'],
    ['sporty styles when they picked no others', ['Athleisure'], '4.'],
  ])('are named for %s', async (_, favoriteStyles, expected) => {
    await styleWith({ wardrobe, favoriteStyles }, [1, 2, 3]);
    expect(lastPrompt()).toContain(`${HEADING}${expected}\n`);
  });

  it.each([[undefined], [[]], [['Boho']]])('are not mentioned when there are none for %j', async favoriteStyles => {
    await styleWith({ wardrobe, favoriteStyles }, [1, 2, 3]);
    expect(lastPrompt()).not.toContain(HEADING);
  });
});

it('names the pieces of an earlier outfit that are left out of this request', async () => {
  const feedback: OutfitFeedback = {
    id: 'f', itemIds: ['tee', 'silk'], itemTitles: ['Item tee', 'Silk scarf shirt'], type: 'dislike', feedback: 'Too nice for this',
    createdAt: '2026-01-01T00:00:00Z',
  };
  await styleWith({ feedback: [feedback] }, [TEE, JEANS, BOOTS]);
  expect(lastPrompt()).toContain('Disliked 1, Silk scarf shirt: Too nice for this');
});

it('tells the AI how comfortable each item is, and nothing about the ones the user was not asked about', async () => {
  const wardrobe = [
    item('corset', 'Tops', { comfort: 'few-minutes', discomforts: ['Digs in', 'Heavy'], wearableWhen: 'special-occasion' }),
    item('joggers', 'Bottoms', { comfort: 'all-day' }),
    item('boots', 'Shoes', { comfort: 'few-hours' }),
    item('coat', 'Outerwear'),
    item('mohair', 'Tops', { comfort: 'few-minutes' }),
    item('pumps', 'Shoes', { comfort: 'few-minutes', discomforts: ['Pinches my toes'], wearableWhen: 'little-walking' }),
    item('loafers', 'Shoes', { comfort: 'few-minutes', wearableWhen: 'layer-under' }),
  ];
  await styleWith({ wardrobe }, [1, 2, 3]);
  expect(lastPrompt()).toContain(
    '1. Item corset | Tops | comfortable: for a few minutes | bothers them: Digs in,Heavy | wear it only: for a special occasion\n' +
      '2. Item joggers | Bottoms | comfortable: all day\n' +
      '3. Item boots | Shoes | comfortable: for a few hours\n' +
      '4. Item coat | Outerwear\n' +
      '5. Item mohair | Tops | comfortable: for a few minutes | wear it only: if the request names it\n' +
      '6. Item pumps | Shoes | comfortable: for a few minutes | bothers them: Pinches my toes | wear it only: for a plan with little walking\n' +
      '7. Item loafers | Shoes | comfortable: for a few minutes | wear it only: with socks or tights\n'
  );
});

it('tells the AI how the user layers an item, and nothing about the ones without an answer', async () => {
  const wardrobe = [
    item('cardigan', 'Tops', { layering: 'over' }),
    item('turtleneck', 'Tops', { layering: 'under' }),
    item('shirt', 'Tops', { layering: 'both' }),
    item('corset', 'Tops', { layering: 'alone' }),
    item('jeans', 'Bottoms'),
    item('boots', 'Shoes'),
  ];
  await styleWith({ wardrobe }, [1, 5, 6]);
  expect(lastPrompt()).toContain(
    '1. Item cardigan | Tops | layering: goes over another top\n' +
      '2. Item turtleneck | Tops | layering: goes under another top\n' +
      '3. Item shirt | Tops | layering: goes over or under another top\n' +
      '4. Item corset | Tops | layering: never with another top over or under it\n' +
      '5. Item jeans | Bottoms\n'
  );
});

it('tells the AI which tops are too short to tuck in', async () => {
  const wardrobe = [
    item('baby tee', 'Tops', { silhouettes: ['cropped'] }),
    item('shirt', 'Tops', { silhouettes: ['hip-length'] }),
    item('jeans', 'Bottoms', { silhouettes: ['cropped'] }),
    item('boots', 'Shoes'),
  ];
  await styleWith({ wardrobe }, [1, 3, 4]);
  expect(lastPrompt()).toContain(
    '1. Item baby tee | Tops | shape: cropped | length: too short to tuck in\n' +
      '2. Item shirt | Tops | shape: hip-length\n' +
      '3. Item jeans | Bottoms | shape: cropped\n'
  );
});

it('tells the AI which skirts are too long for the pants under them to show', async () => {
  const wardrobe = [
    item('long skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['a-line', 'floor-length'] }),
    item('midi skirt', 'Bottoms', { subCategory: 'Skirt', silhouettes: ['midi'] }),
    item('trousers', 'Bottoms', { subCategory: 'Pants', silhouettes: ['full-length'] }),
    item('tee', 'Tops'),
    item('boots', 'Shoes'),
  ];
  await styleWith({ wardrobe }, [1, 4, 5]);
  expect(lastPrompt()).toContain(
    '1. Item long skirt | Skirt | shape: a-line,floor-length | length: hides pants under it\n' +
      '2. Item midi skirt | Skirt | shape: midi\n' +
      '3. Item trousers | Pants | shape: full-length\n'
  );
});

describe('a piece that the user only wears on its own', () => {
  const wardrobe = [
    item('corset', 'Tops', { layering: 'alone' }), item('tee', 'Tops'), item('jeans', 'Bottoms'), item('boots', 'Shoes'), item('coat', 'Outerwear'),
  ];

  it('is never shown with another top, and can go under a coat', async () => {
    const styled = await styleWith({ wardrobe }, [1, 2, 3, 4], [1, 3, 4, 5]);
    expect(styled).toEqual([['corset', 'jeans', 'boots', 'coat']]);
  });

  it('is shown with another top when the user picked both', async () => {
    const selectedItems = [wardrobe[0], wardrobe[1]];
    expect(await styleWith({ wardrobe, selectedItems }, [1, 2, 3, 4])).toHaveLength(1);
  });
});

describe('the picks in the profile', () => {
  it('reach the AI, apart from the ones that say nothing', async () => {
    const user = await createTestUser();
    const call = (method: 'get' | 'post', url: string) =>
      request(app)[method](url).set('Authorization', `Bearer ${auth.token(user.id)}`);
    const own = [item('own-tee', 'Tops'), item('own-jeans', 'Bottoms'), item('own-boots', 'Shoes')];
    for (const { id, ...details } of own) {
      await db.insertItem({ ...details, id: `${user.id}-${id}` }, user.id);
    }

    const picks = {
      usualBoldness: 'Safe', favoriteStyles: ['Classic', 'Workwear'], brands: ['Muji', 'Toast'], preferredFit: 'Looser', favoriteColors: ['All black', 'rust'],
      comfortNeeds: ['Flat shoes'], bodyTemperature: 'Cold',
    };
    await call('post', '/api/user/profile').send(picks).expect(200);
    await call('post', '/api/user/profile').send({ height: 65, comfortNeeds: [] }).expect(200);
    expect((await call('get', '/api/user/profile')).body).toMatchObject({ ...picks, comfortNeeds: [], height: 65 });

    queueAIResponse(answer([1, 2, 3]));
    await call('post', '/api/outfits/generate').send({});
    expect(lastPrompt()).toContain(
      '# What they usually like, unless the request says otherwise\n' +
        'Styles: Classic, Workwear\n' +
        'Favorite brands: Muji, Toast\n' +
        'Fit: loose\n' +
        'Colors they like to wear: All black, rust\n' +
        'Gets cold easily, so dress them a little warmer than the temperature suggests\n\n'
    );
    await cleanupTestUser(user.id);
  });
});

describe('someone who does not wear shoes', () => {
  let user: TestUser;
  const generate = (form: object = {}) =>
    request(app).post('/api/outfits/generate').set('Authorization', `Bearer ${auth.token(user.id)}`).send(form);
  const own = async (id: string, category: string) => db.insertItem({ ...item(id, category), id: `${user.id}-${id}` }, user.id);

  beforeEach(async () => {
    user = await createTestUser();
    await db.upsertProfile(user.id, { comfortNeeds: ['No shoes in my outfits'] });
    await own('own-tee', 'Tops');
  });
  afterEach(() => cleanupTestUser(user.id));

  it('needs only a top and a bottom', async () => {
    const refused = await generate();
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({
      error: 'Need at least one top and bottom to generate outfits', missingCategories: ['bottoms'],
    });

    await own('own-jeans', 'Bottoms');
    queueAIResponse(answer([1, 2]));
    const made = await generate();
    expect(made.body.outfits[0].items.toSorted()).toEqual(['Item own-jeans', 'Item own-tee']);
  });

  it('leaves out the shoes they own, unless they picked a pair for this outfit', async () => {
    await own('own-jeans', 'Bottoms');
    await own('own-boots', 'Shoes');
    queueAIResponse(answer([1, 2]));
    await generate();
    expect(lastPrompt()).not.toContain('own-boots');

    queueAIResponse(answer([1, 2, 3]));
    const made = await generate({ selectedItemIds: [`${user.id}-own-boots`] });
    expect(made.body.outfits[0].items).toContain('Item own-boots');
  });
});

describe('comparing two models', () => {
  let user: TestUser;
  const call = (method: 'get' | 'post' | 'put', url = '', as = user) =>
    request(app)[method](`/api/outfit-comparisons${url}`).set('Authorization', `Bearer ${auth.token(as.id)}`);
  const generate = (body: object) =>
    request(app).post('/api/outfits/generate').set('Authorization', `Bearer ${auth.token(user.id)}`).send(body);
  const own = (id: string) => `${user.id}-${id}`;

  /** The two strategies run side by side, so the reply depends on which one is asking. */
  const answerBoth = (current = [['tee', 'jeans', 'boots']], strong = [['blouse', 'skirt', 'heels']]) =>
    fakeCreateCompletion.mockImplementation(async ({ response_format }) => {
      const outfits = response_format.json_schema.name === 'outfitStylist' ? current : strong;
      const numberOf = (id: string) => lastWardrobe.findIndex(({ id: itemId }) => itemId === own(id)) + 1;
      const reply = answer(...outfits.map(ids => ids.map(numberOf)));
      return { choices: [{ message: { content: JSON.stringify(reply) } }] };
    });
  let lastWardrobe: WardrobeItem[];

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

  it('hides the strategies until every request is judged, then counts them', async () => {
    answerBoth();
    expect((await call('get')).body).toEqual({ total: 2, judged: 0 });

    for (const prompt of ['Picnic', 'Office day']) {
      const { body } = await call('post');
      expect(body.open.prompt).toBe(prompt);
      expect(JSON.stringify(body)).not.toMatch(/stylist|strong|strategy/i);
      expect(body.results).toBeUndefined();

      const strongSide = body.open.left.includes(own('blouse')) ? 'left' : 'right';
      const judged = await call('put', `/${body.open.id}/choice`).send({ choice: strongSide });
      expect(judged.status).toBe(200);
    }
    expect((await call('get')).body).toEqual({
      total: 2, judged: 2, results: { stylist: 0, strongStylist: 2, tie: 0 },
    });
  });

  it('judges the outfits of a request one at a time', async () => {
    answerBoth([['tee', 'jeans', 'boots'], ['tee', 'skirt', 'heels'], ['blouse', 'jeans', 'heels']], [['blouse', 'skirt', 'heels'], ['tee', 'jeans', 'heels']]);
    const first = (await call('post')).body;
    expect(first.open).toMatchObject({ prompt: 'Picnic', outfitNumber: 1, outfitCount: 2 });
    expect([first.open.left, first.open.right]).toContainEqual([own('tee'), own('jeans'), own('boots')]);

    const second = (await call('put', `/${first.open.id}/choice`).send({ choice: 'left' })).body;
    expect(second).toMatchObject({ judged: 0, open: { prompt: 'Picnic', outfitNumber: 2, outfitCount: 2 } });
    expect([second.open.left, second.open.right]).toContainEqual([own('tee'), own('skirt'), own('heels')]);

    const done = (await call('put', `/${second.open.id}/choice`).send({ choice: 'tie' })).body;
    expect(done).toEqual({ total: 2, judged: 1 });
  });

  it('keeps the note that explains a choice', async () => {
    answerBoth();
    const { id } = (await call('post')).body.open;
    const tooLong = await call('put', `/${id}/choice`).send({ choice: 'left', notes: 'x'.repeat(1001) });
    expect(tooLong.status).toBe(400);
    await call('put', `/${id}/choice`).send({ choice: 'left', notes: ' B is too plain ' });
    expect((await db.getOutfitComparisons(user.id))[0]).toMatchObject({ choice: 'left', notes: 'B is too plain' });
  });

  it('leaves out answers about strategies that are no longer compared', async () => {
    const outfits = [[own('tee')]];
    await db.insertOutfitComparison(user.id, {
      id: own('old'), prompt: 'Picnic', createdAt: '2026-01-01T00:00:00Z',
      leftStrategy: 'stylist', leftOutfits: outfits, rightStrategy: 'original', rightOutfits: outfits,
    });
    await db.updateComparisonChoice(own('old'), 'left', '');
    expect((await call('get')).body).toEqual({ total: 2, judged: 0 });

    answerBoth();
    expect((await call('post')).body.open.prompt).toBe('Picnic');
  });

  it('does not show the stylist what the user saved for the same request', async () => {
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
    const paidCalls = fakeCreateCompletion.mock.calls.length;
    const again = await call('post');
    expect(again.body).toEqual(first.body);
    expect(fakeCreateCompletion).toHaveBeenCalledTimes(paidCalls);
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
      { items: expect.arrayContaining(['Item tee', 'Item jeans', 'Item boots']), worn: [], justification: 'It works.', stylingSuggestions: [] },
    ]);
    expect(await db.getSeenOutfits(user.id, 5)).toEqual([{ itemIds: [own('tee'), own('jeans'), own('boots')], worn: [] }]);
  });

  it('remembers the pieces they saw worn in another way, outfit by outfit and latest first', async () => {
    const backToFront = (itemId: string) => [{ itemId, how: 'Back to front' }];
    const show = (worn: { itemId: string; how: string }[]) =>
      db.insertShownOutfits(user.id, [{ itemIds: ['shirt'], stylingSuggestions: [], worn }]);
    await show(backToFront('older'));
    await new Promise(resolve => setTimeout(resolve, 5));
    await show([]);
    await new Promise(resolve => setTimeout(resolve, 5));
    await show(backToFront('newer'));
    const wornIn = async (limit: number) => (await db.getSeenOutfits(user.id, limit)).map(({ worn }) => worn);
    expect(await wornIn(5)).toEqual([backToFront('newer'), [], backToFront('older')]);
    expect(await wornIn(1)).toEqual([backToFront('newer')]);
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
    expect(response.body.error).toBe('Choose at most one pair of shoes, one bag, one hat, one scarf and one pair of gloves.');
    expect(fakeCreateCompletion).not.toHaveBeenCalled();
  });
});
