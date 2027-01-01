import type { WardrobeColorOption, WardrobeItem } from '../domain';
import {
  type CheckContext, type CheckCount, type CheckedOutfit, countProblems, findProblems, findSetProblems,
} from '../scripts/outfitBench/checks';
import { describeAgreement, type GradedJudgment, splitJudgments } from '../scripts/outfitBench/agreement';
import { type Complaint, describeComplaints, type Grade, gradeOutfit, type Judgment, type PersonalStyle } from '../scripts/outfitBench/grader';
import {
  chanceOfLuck, findRegressions, type RegressionRun, writeRegressionReport,
} from '../scripts/outfitBench/regressionReport';
import { findDisliked } from '../scripts/outfitBench/snapshot';
import { describeTestRequest } from '../scripts/outfitBench/testRequests';
import { fakeCreateCompletion, resetFakeAI } from './fakeOpenAI';
import * as db from '../database';

const item = (id: string, category: string, description?: string): WardrobeItem => ({
  id, title: `Item ${id}`, category, description, createdAt: '2026-01-01T00:00:00Z',
});
const [tee, blouse] = [item('tee', 'Tops'), item('blouse', 'Tops')];
const [jeans, skirt] = [item('jeans', 'Bottoms'), item('skirt', 'Bottoms')];
const [boots, heels] = [item('boots', 'Shoes', 'In repair'), item('heels', 'Shoes')];

const context: CheckContext = { wardrobe: [tee, jeans, boots], selectedItems: [], styleRules: [], disliked: [] };
/** The app itself writes the tip about the layers. */
const layerTips = (items: WardrobeItem[]) => [`Layers: ${items.map(({ title }) => title).join(', ')}.`];
const wear = (...items: WardrobeItem[]): CheckedOutfit => ({ items, worn: [], tips: layerTips(items) });
const problemsOf = (items: WardrobeItem[], asked: Partial<CheckContext> = {}) => findProblems([wear(...items)], { ...context, ...asked })[0];
const setProblemsOf = (outfits: CheckedOutfit[], asked: Partial<CheckContext> = {}) =>
  findSetProblems({ outfits, fahrenheit: asked.fahrenheit ?? null }, { ...context, ...asked });

describe('checks on an outfit', () => {
  const coat: WardrobeItem = { ...item('coat', 'Outerwear'), warmth: 'warm' };
  const maxi: WardrobeItem = { ...skirt, subCategory: 'Skirt', silhouettes: ['maxi', 'a-line'] };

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

  it('finds hair tips that are missing, do not fit under a hat, or need sleek hair', () => {
    const beanie: WardrobeItem = { ...item('beanie', 'Accessories'), subCategory: 'Beanie' };
    const tipProblems = (hairTip: string | undefined, hair: CheckContext['hair'] = { description: ['Curly'], hasLittleTime: false }) =>
      findProblems([{ items: [tee, jeans, boots, beanie], worn: [], tips: [], hairTip }], { ...context, hair })[0];
    expect(tipProblems('Wear it in a low braid.')).toEqual([]);
    expect(tipProblems(undefined)).toEqual(['no hair tip']);
    expect(findProblems([wear(tee, jeans, boots, beanie)], context)[0]).toEqual([]);
    expect(tipProblems('Twist it into a claw clip.')).toEqual(['a hairstyle that does not fit under the hat']);
    expect(tipProblems('Smooth it into a sleek low bun.')).toEqual(['a hairstyle that needs heat or sleek hair']);
  });

  it('finds a surprise without an idea, and an idea on a piece that cannot do it', () => {
    const longSkirt: WardrobeItem = { ...maxi, warmth: 'lightweight' };
    const knotted = (bottom: WardrobeItem) =>
      findProblems([{ items: [blouse, bottom, boots], worn: [{ itemId: 'skirt', how: 'Knot the hem at one knee' }], tips: [] }], context)[0];
    expect(problemsOf([tee, jeans, boots], { boldness: 'surprise' })).toEqual(['a surprise without an idea that is one']);
    expect(problemsOf([tee, jeans, boots], { boldness: 'bold' })).toEqual([]);
    expect(knotted(longSkirt)).toEqual([]);
    expect(knotted({ ...longSkirt, description: 'Skirt with slight slit' })).toEqual(['an idea that the piece is not made for']);
  });

  it('finds loose hair under a scarf, unless the scarf is worn in another way', () => {
    const scarf: WardrobeItem = { ...item('scarf', 'Accessories'), subCategory: 'Scarf' };
    const looseHair = { items: [tee, jeans, boots, scarf], tips: [], hairTip: 'One side pinned back: Sweep it above the ear.' };
    const hair = { description: ['Curly'], hasLittleTime: false };
    expect(findProblems([{ ...looseHair, worn: [] }], { ...context, hair })[0]).toEqual(['loose hair under a scarf or a high neck']);
    expect(findProblems([{ ...looseHair, worn: [{ itemId: 'scarf', how: 'As a belt' }] }], { ...context, hair })[0]).toEqual([]);
  });

  it('finds pants that a skirt hides, unless the skirt is worn in another way', () => {
    const items = [tee, maxi, jeans, boots];
    expect(problemsOf(items)).toEqual(['pants that cannot be seen under a long skirt']);
    expect(findProblems([{ items, tips: [], worn: [{ itemId: 'skirt', how: 'Pin it up at one hip' }] }], context)).toEqual([[]]);
    expect(problemsOf([tee, { ...maxi, silhouettes: ['mini'] }, jeans, boots])).toEqual([]);
  });

  it('finds skorts over pants, and two pairs of pants unless it freezes', () => {
    const joggers: WardrobeItem = { ...item('joggers', 'Bottoms'), subCategory: 'Joggers' };
    const skort: WardrobeItem = { ...skirt, subCategory: 'Skirt', description: 'A pleated skort' };
    expect(problemsOf([tee, skort, jeans, boots])).toEqual(['a skort over pants']);
    expect(problemsOf([tee, joggers, jeans, boots])).toEqual(['two pairs of pants when it is not freezing']);
    expect(problemsOf([tee, blouse, coat, joggers, jeans, boots], { fahrenheit: 20 })).toEqual([]);
  });

  it('finds a tip about pants when the outfit has none', () => {
    const mini: WardrobeItem = { ...skirt, subCategory: 'Skirt' };
    const tips = ['Item skirt: Wear it over the full-length pants'];
    expect(findProblems([{ items: [tee, mini, boots], tips, worn: [] }], context)[0]).toEqual(['a tip about pants when the outfit has none']);
    expect(findProblems([{ items: [tee, mini, jeans, boots], tips, worn: [] }], context)[0]).toEqual([]);
  });

  it('wants another top with a sheer one', () => {
    const sheer: WardrobeItem = { ...blouse, sheerness: 'sheer' };
    expect(problemsOf([sheer, jeans, boots])).toEqual(['a sheer top without another top']);
    expect(problemsOf([sheer, tee, jeans, boots])).toEqual([]);
  });

  it('checks warmth only when the request gives a temperature', () => {
    const tooFewLayers = [
      'fewer than two layers below 60°F', 'fewer than three layers, and nothing warm under the coat, at 50°F or below',
    ];
    const noCoat = 'no outerwear at 50°F or below';
    expect(problemsOf([tee, jeans, boots])).toEqual([]);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 50 })).toEqual([noCoat, ...tooFewLayers]);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 60 })).toEqual([]);
    expect(problemsOf([tee, jeans, boots], { fahrenheit: 32 })).toEqual([
      noCoat, 'no warm coat at 32°F or below', 'too few layers for freezing weather', ...tooFewLayers,
      'fewer than two layers that are more than thin at 32°F or below',
    ]);
    expect(problemsOf([tee, blouse, coat, jeans, boots], { fahrenheit: 5 })).toEqual(['too few layers for freezing weather']);
    expect(problemsOf([tee, coat, jeans, boots], { fahrenheit: 75 })).toEqual(['a warm sweater or coat above 70°F']);
  });

  it('finds warm pieces and extra layers in the heat', () => {
    const shorts: WardrobeItem = { ...item('shorts', 'Bottoms'), subCategory: 'Shorts' };
    const vest = item('vest', 'Outerwear');
    const woolPants: WardrobeItem = { ...jeans, fabrics: ['wool'] };
    expect(problemsOf([tee, shorts, heels], { fahrenheit: 110 })).toEqual([]);
    expect(problemsOf([tee, blouse, shorts, heels], { fahrenheit: 110 })).toEqual(['more than one layer at 90°F or above']);
    expect(problemsOf([tee, vest, shorts, heels], { fahrenheit: 110 })).toEqual([
      'a piece that is too warm for hot weather', 'more than one layer at 90°F or above',
    ]);
    expect(problemsOf([tee, vest, shorts, heels], { fahrenheit: 85 })).toEqual([]);
    expect(problemsOf([tee, woolPants, heels], { fahrenheit: 85 })).toEqual(['a piece that is too warm for hot weather']);
    expect(problemsOf([tee, woolPants, heels], { fahrenheit: 85, selectedItems: [woolPants] })).toEqual([]);
  });

  it('wants covered legs in the rain', () => {
    const shorts: WardrobeItem = { ...item('shorts', 'Bottoms'), subCategory: 'Shorts' };
    expect(problemsOf([tee, shorts, boots], { mayRain: true })).toEqual(['bare legs in the rain']);
    expect(problemsOf([tee, jeans, boots], { mayRain: true })).toEqual([]);
  });
});

describe('checks for the weather', () => {
  const shirt: WardrobeItem = { ...blouse, subCategory: 'Button-Ups', fit: 'relaxed', silhouettes: ['long-sleeve', 'hip-length'] };
  const tank: WardrobeItem = { ...tee, silhouettes: ['sleeveless'] };
  const coat = item('coat', 'Outerwear');
  const wearShirt = (fahrenheit: number, how?: string, asked: Partial<CheckContext> = {}) =>
    findProblems([{ items: [shirt, jeans, heels], tips: [], worn: how ? [{ itemId: 'blouse', how }] : [] }], { ...context, fahrenheit, ...asked })[0];
  const onTheArms = 'long sleeves on the arms at 85°F or above';
  const atAll = 'a piece with long sleeves at 95°F or above, however it is worn';

  it('allows long sleeves in the heat only off the arms, and not at all from 95°F', () => {
    expect(wearShirt(84)).toEqual([]);
    expect(wearShirt(85)).toEqual([onTheArms]);
    expect(wearShirt(85, 'Push it back off both shoulders')).toEqual([onTheArms]);
    expect(wearShirt(94, 'Button it under your arms as a halter top')).toEqual([]);
    expect(wearShirt(95, 'Button it under your arms as a halter top')).toEqual([atAll]);
    expect(wearShirt(95, undefined, { selectedItems: [shirt] })).toEqual([]);
  });

  it('wants two layers below 60°F, and a coat counts', () => {
    const problem = 'fewer than two layers below 60°F';
    const tooCold = 'layers that are not warm enough together';
    expect(problemsOf([tank, jeans, heels], { fahrenheit: 60 })).toEqual([tooCold]);
    expect(problemsOf([tank, jeans, heels], { fahrenheit: 59 })).toEqual([problem, tooCold]);
    expect(problemsOf([tank, coat, jeans, heels], { fahrenheit: 59 })).toEqual([]);
  });

  it('wants three layers from 50°F down, or something warm under the coat', () => {
    const problem = 'fewer than three layers, and nothing warm under the coat, at 50°F or below';
    const sweater: WardrobeItem = { ...blouse, warmth: 'warm' };
    expect(problemsOf([tank, coat, jeans, heels], { fahrenheit: 51 })).toEqual([]);
    expect(problemsOf([tank, coat, jeans, heels], { fahrenheit: 50 })).toEqual([problem]);
    expect(problemsOf([tank, blouse, coat, jeans, heels], { fahrenheit: 50 })).toEqual([]);
    expect(problemsOf([sweater, coat, jeans, heels], { fahrenheit: 50 })).toEqual([]);
  });

  it('wants more than two layers under a thin jacket from 40°F down', () => {
    const problem = 'only a thin jacket over fewer than three layers at 40°F or below';
    const rainJacket: WardrobeItem = { ...coat, warmth: 'lightweight' };
    expect(problemsOf([tank, blouse, rainJacket, jeans, heels], { fahrenheit: 41 })).toEqual([]);
    expect(problemsOf([tank, blouse, rainJacket, jeans, heels], { fahrenheit: 40 })).toEqual([problem]);
    expect(problemsOf([tank, blouse, item('sweater', 'Tops'), rainJacket, jeans, heels], { fahrenheit: 40 })).toEqual([]);
    expect(problemsOf([tank, blouse, { ...coat, warmth: 'medium' }, jeans, heels], { fahrenheit: 40 })).toEqual([]);
  });

  it('wants something warmer than thin tops under a coat when it freezes', () => {
    const problem = 'fewer than two layers that are more than thin at 32°F or below';
    const thin = (top: WardrobeItem): WardrobeItem => ({ ...top, warmth: 'lightweight' });
    const winterCoat: WardrobeItem = { ...coat, warmth: 'warm' };
    expect(problemsOf([thin(tank), thin(blouse), winterCoat, jeans, heels], { fahrenheit: 32 })).toEqual([problem]);
    expect(problemsOf([thin(tank), thin(blouse), winterCoat, jeans, heels], { fahrenheit: 33 })).toEqual([]);
    expect(problemsOf([thin(tank), { ...blouse, warmth: 'medium' }, winterCoat, jeans, heels], { fahrenheit: 32 })).toEqual([]);
  });

  it('finds tips to wear the coat open when it freezes', () => {
    const problem = 'a tip to wear the coat open at 32°F or below';
    const withTip = (tip: string, fahrenheit: number) => {
      const outfit = wear(tank, blouse, coat, jeans, heels);
      return findProblems([{ ...outfit, tips: [...outfit.tips, tip] }], { ...context, fahrenheit })[0];
    };
    expect(withTip('Leave the coat open to show the blouse.', 30)).toContain(problem);
    expect(withTip('Leave the coat open to show the blouse.', 40)).not.toContain(problem);
    expect(withTip('Wear the necklace under the coat at the open neckline.', 30)).not.toContain(problem);
    expect(withTip('Keep the coat open indoors to show the blouse.', 30)).not.toContain(problem);
  });

  it('keeps layers out of the rain that their notes say are not for it', () => {
    const problem = 'a layer that is not for rain, with no rain jacket over it';
    const silk: WardrobeItem = { ...blouse, description: 'Silk. Not for rain.' };
    const rainJacket: WardrobeItem = { ...coat, title: 'Long rain jacket' };
    expect(problemsOf([tank, silk, coat, jeans, heels], { mayRain: true })).toContain(problem);
    expect(problemsOf([tank, silk, rainJacket, jeans, heels], { mayRain: true })).not.toContain(problem);
    expect(problemsOf([tank, silk, coat, jeans, heels])).not.toContain(problem);
  });

  it('does not take a hoodie for a winter coat', () => {
    const hoodie: WardrobeItem = { ...coat, title: 'Zip Hoodie', warmth: 'warm' };
    expect(problemsOf([tank, blouse, hoodie, jeans, heels], { fahrenheit: 30 })).toContain('no warm coat at 32°F or below');
    expect(problemsOf([tank, blouse, { ...hoodie, title: 'Wool Coat' }, jeans, heels], { fahrenheit: 30 })).not.toContain('no warm coat at 32°F or below');
  });
});

describe('checks on the styling', () => {
  const fitted = (id: string, color: WardrobeColorOption): WardrobeItem =>
    ({ ...item(id, 'Tops'), fit: 'slim', colors: [color], silhouettes: ['long-sleeve'] });
  const [black, alsoBlack, white] = [fitted('one', 'black'), fitted('two', 'black'), fitted('three', 'white')];
  const withTips = (tips: string[], ...items: WardrobeItem[]) =>
    findProblems([{ items: [...items, jeans, boots], tips, worn: [] }], { ...context, wardrobe: [tee, blouse, jeans, boots] })[0];

  it('finds two fitted tops that look the same, unless one is tied around the other', () => {
    const problem = 'two fitted tops of the same color and sleeve length';
    expect(problemsOf([black, alsoBlack, jeans, boots])).toEqual([problem]);
    expect(problemsOf([black, white, jeans, boots])).toEqual([]);
    const tied = { ...wear(black, alsoBlack, jeans, boots), worn: [{ itemId: 'two', how: 'Knot its sleeves at your hip' }] };
    expect(findProblems([tied], context)).toEqual([[]]);
  });

  it('finds tips about pieces that are not worn, and layers without one', () => {
    expect(withTips(['Knot Item blouse at the front.'], tee)).toEqual(['a tip about a piece that is not in the outfit']);
    expect(withTips([], tee, blouse)).toEqual(['a top under or over another that no tip mentions']);
  });

  it('finds a tip to tuck in a cropped top', () => {
    const cropped: WardrobeItem = { ...tee, silhouettes: ['cropped'] };
    expect(withTips(['Tuck Item tee into the jeans.'], cropped)).toEqual(['a tip to tuck in a cropped top']);
    expect(withTips(['Leave Item tee untucked.'], cropped)).toEqual([]);
    expect(withTips(['Tuck Item tee into the jeans.'], tee)).toEqual([]);
  });

  it('finds a bow at the back of the waist that a jacket hides', () => {
    const jacket: WardrobeItem = { ...item('jacket', 'Outerwear'), silhouettes: ['hip-length'] };
    const tiedWith = (...jackets: WardrobeItem[]) => findProblems([{
      ...wear(tee, jeans, boots, ...jackets),
      worn: [{ itemId: 'jeans', how: 'Pull the back in with a ribbon through the two back belt loops and tie it in a bow' }],
    }], context)[0];
    const hidden = 'a bow at the back of the waist, under a jacket that hides it';
    expect(tiedWith(jacket)).toContain(hidden);
    expect(tiedWith({ ...jacket, silhouettes: ['cropped'] })).not.toContain(hidden);
    expect(tiedWith()).not.toContain(hidden);
  });

  it('finds a belt over a coat, except over a long one for a cold plan outdoors', () => {
    const belt: WardrobeItem = { ...item('belt', 'Accessories'), subCategory: 'Belt' };
    const wool: WardrobeItem = { ...item('wool', 'Outerwear'), title: 'Wool Coat' };
    const puffer: WardrobeItem = { ...wool, title: 'Long Puffer' };
    const PROBLEM = 'a belt over a coat that comes off';
    const OVER_THE_COAT = 'Fasten it over the scarf and closed coat at the waist';
    const beltedOver = (outerwear: WardrobeItem, prompt: string, fahrenheit: number) => (how: string) =>
      findProblems([{ ...wear(tee, jeans, boots, belt, outerwear), worn: [{ itemId: 'belt', how }] }], { ...context, prompt, fahrenheit })[0];
    expect(beltedOver(wool, 'A winter market', 25)(OVER_THE_COAT)).not.toContain(PROBLEM);
    expect(beltedOver(puffer, 'A winter market', 25)(OVER_THE_COAT)).toContain(PROBLEM);
    expect(beltedOver(puffer, 'A winter market', 25)('Hang it down the front of the puffer, with the belt over both')).toContain(PROBLEM);
    expect(beltedOver(wool, 'Dinner with friends', 25)(OVER_THE_COAT)).toContain(PROBLEM);
    expect(beltedOver(wool, 'An outdoor concert', 60)(OVER_THE_COAT)).toContain(PROBLEM);
    expect(beltedOver(puffer, 'Dinner with friends', 25)('Cross it over the other belt, over the cardigan')).not.toContain(PROBLEM);
  });

  describe('of a shirt worn in another way', () => {
    const shirt: WardrobeItem = {
      ...item('shirt', 'Tops'), subCategory: 'Button-Ups', fit: 'relaxed', silhouettes: ['collared', 'hip-length', 'long-sleeve'],
    };
    const tooThin = 'a stretchy or see-through shirt worn strapless or back to front';
    const stretchy: WardrobeItem = { ...shirt, description: 'A bit stretchy and slightly see-through.' };
    const wornAs = (how: string, ...tops: WardrobeItem[]) =>
      findProblems([{ ...wear(...tops, jeans, boots), worn: [{ itemId: 'shirt', how }] }], context)[0];

    it('wants a top under one that is wrapped shut without buttons', () => {
      const wrapped = 'Wrap it like a robe, pull one side across the other and tuck it in';
      expect(wornAs(wrapped, shirt)).toEqual(['a shirt wrapped shut without buttons, with no top under it']);
      expect(wornAs(wrapped, shirt, tee)).toEqual([]);
    });

    it.each(['As a strapless top, with the sleeves tied in front', 'Back to front, buttoned down the back'])('wants a firm, opaque one: %s', how => {
      expect(wornAs(how, stretchy)).toEqual([tooThin]);
      expect(wornAs(how, { ...shirt, sheerness: 'semi-sheer' })).toContain(tooThin);
      expect(wornAs(how, { ...shirt, description: 'Crisp cotton, not sheer.' })).toEqual([]);
    });

    it('allows a stretchy one to be worn as usual', () => {
      expect(problemsOf([stretchy, jeans, boots])).toEqual([]);
    });
  });
});

it('checks style rules that were written out for code', () => {
  const problem = 'breaks a style rule that the app keeps only as a sentence';
  const noBoots = { rule: 'No boots for a picnic, unless with a skirt', asked: 'picnic', pieces: [['boots']], unlessWith: ['skirt'] };
  const asked = { prompt: 'Picnic in the park', personalChecks: [noBoots] };
  expect(problemsOf([tee, jeans, boots], asked)).toEqual([problem]);
  expect(problemsOf([tee, skirt, boots], asked)).toEqual([]);
  expect(problemsOf([tee, jeans, heels], asked)).toEqual([]);
  expect(problemsOf([tee, jeans, boots], { ...asked, prompt: 'Office' })).toEqual([]);
});

describe('checks on a set', () => {
  const pieces = (category: string, name: string) => Array.from({ length: 5 }, (_, index) => item(`${name}${index}`, category));
  const [tops, sweaters, pants, coats] = [pieces('Tops', 'top'), pieces('Tops', 'sweater'), pieces('Bottoms', 'pants'), pieces('Outerwear', 'coat')];
  const wardrobe = [...tops, ...sweaters, ...pants, ...coats, boots];
  const layered = tops.map((top, index) => wear(top, sweaters[index], pants[index], coats[index], boots));

  it('finds nothing wrong with five different, layered outfits', () => {
    expect(setProblemsOf(layered, { wardrobe, fahrenheit: 45 })).toEqual([]);
  });

  it('finds sets with long pants in most outfits only in great heat', () => {
    const inPants = tops.map((top, index) => wear(top, pants[index], boots));
    expect(setProblemsOf(inPants, { wardrobe, fahrenheit: 110 })).toEqual(['three outfits or more in long pants at 90°F or above']);
    expect(setProblemsOf(inPants, { wardrobe, fahrenheit: 85 })).toEqual([]);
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
    answers: [{ prompt: 'Picnic', problems: ['fewer than five outfits'], outfits: [{ itemIds: ['tee', 'jeans'], titles: ['Tee', 'Jeans'], reason: 'Easy.', tips: [], worn: ['Tee: Back to front'], problems: ['bare legs'], critiques: ['Grader, not their style: Too plain.'] }] }],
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

  it('counts outfits with any problem for each boldness', () => {
    const answer = (boldness: CheckContext['boldness'], ...outfits: CheckedOutfit[]) => ({ set: { outfits, fahrenheit: null }, context: { ...context, boldness } });
    const counts = countProblems([answer('safe', wear(tee, jeans, boots)), answer('bold', wear(tee, jeans, boots), wear(tee, boots))]);
    const problem = (boldness: string) => `any problem with an outfit, when asked for ${boldness}`;
    expect(counts).toContainEqual({ problem: problem('safe'), mustNeverHappen: false, checked: 1, failed: 0 });
    expect(counts).toContainEqual({ problem: problem('bold'), mustNeverHappen: false, checked: 2, failed: 1 });
  });

  it('reports the verdict first, then every outfit', () => {
    const report = writeRegressionReport(regressionRun([count(7)]), regressionRun([count(0)]));
    expect(report).toMatch(/^# Failed: bare legs/);
    expect(report).toContain('| bare legs | 0 of 150 | 7 of 150 | **worse** |');
    expect(report).toContain('## Picnic\n\n**fewer than five outfits**\n\n- Tee + Jeans (Tee: Back to front; **bare legs**)\n  - Grader, not their style: Too plain.');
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

describe('the grader', () => {
  const gradeWith = (chances: Partial<Record<Complaint | 'excited', number>> = {}): Grade => ({
    note: 'Nice, but the boots are too bulky.', clash: 10, impossible: 10, tame: 10, wrongPlan: 10, excited: 10, ...chances,
  });

  beforeAll(() => db.initializeSchema());
  beforeEach(() => {
    process.env.OPENAI_API_KEY = 'test';
  });
  afterEach(() => {
    resetFakeAI();
    delete process.env.OPENAI_API_KEY;
  });
  afterAll(() => db.closeDatabase());

  /** What the grader reads about the person and the outfit. */
  async function readPrompt(style: Partial<PersonalStyle>, outfit: Parameters<typeof gradeOutfit>[1]): Promise<string> {
    let prompt = '';
    fakeCreateCompletion.mockImplementation(async ({ messages }) => {
      prompt = messages[1].content;
      const evidence = { shoes: '', pieces: '', trick: '', bold: '' };
      return { choices: [{ message: { content: JSON.stringify({ ...evidence, ...gradeWith(), refuse: 5 }) } }] };
    });
    await gradeOutfit({ styleRules: [], judgments: [], ...style }, outfit);
    return prompt;
  }

  it('sees the outfit as it is worn, the tips and what the person said before', async () => {
    const overalls: WardrobeItem = { ...jeans, fit: 'oversized', silhouettes: ['wide-leg'], formalities: ['casual'] };
    const prompt = await readPrompt(
      {
        stylePreferences: 'Mostly black',
        styleRules: ['No bulky shoes'],
        judgments: [
          { prompt: 'Office day', items: [tee, skirt], worn: [{ itemId: 'tee', how: 'Tied at the waist' }], verdict: 'fail', reason: 'Too\nplain' },
          { items: [tee, jeans], verdict: 'pass', excitement: 'excited', reason: 'Love it' },
          { items: [tee, heels], verdict: 'pass', reason: 'Good' },
          { prompt: 'No reason given', items: [tee, boots], verdict: 'pass' },
        ],
      },
      { prompt: 'Picnic', items: [tee, overalls, boots], worn: [{ itemId: 'tee', how: 'Back to front' }], tips: ['Roll the hems'] }
    );

    expect(prompt).toContain('# The outfit now\nPicnic\nItem tee (Back to front) + Item jeans + Item boots');
    expect(prompt).toContain('Item jeans | oversized | wide-leg | casual');
    expect(prompt).toContain('Item boots | In repair');
    expect(prompt).toContain('- Roll the hems');
    expect(prompt).toContain('Mostly black\n- No bulky shoes');
    expect(prompt).toContain('TURNED DOWN | Office day | Item tee (Tied at the waist) + Item skirt | "Too plain"');
    expect(prompt).toContain('EXCITED | - | Item tee + Item jeans | "Love it"');
    expect(prompt).toContain('WOULD WEAR | - | Item tee + Item heels | "Good"');
    expect(prompt).not.toContain('No reason given');
  });

  it('reads the outfits that are most alike, the closest last', async () => {
    const plain = Array.from({ length: 45 }, (_, index): Judgment => ({ items: [tee], verdict: 'pass', reason: `Plain ${index}` }));
    const closest: Judgment = { items: [tee, jeans, boots], verdict: 'fail', reason: 'These boots are too bulky' };
    const prompt = await readPrompt({ judgments: [closest, ...plain] }, { items: [tee, jeans, boots] });
    expect(prompt.match(/WOULD WEAR/g)).toHaveLength(39);
    expect(prompt.indexOf('These boots')).toBeGreaterThan(prompt.indexOf('Plain 44'));
  });

  it('gives the likely complaints with the note, and nothing when none is likely', () => {
    expect(describeComplaints(gradeWith({ clash: 70, tame: 49, impossible: 40 }))).toEqual([
      'Grader, pieces that do not go together (70%), cannot be worn like that (40%): Nice, but the boots are too bulky.',
    ]);
    expect(describeComplaints(gradeWith())).toEqual([]);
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

  it('is compared with what the person said about each kind of problem, and about excitement', () => {
    const graded = (judgment: Omit<Judgment, 'items'>, chances: Parameters<typeof gradeWith>[0] = {}): GradedJudgment => (
      { judgment: { ...judgment, items: [tee] }, grade: gradeWith(chances) }
    );
    expect(describeAgreement([
      graded({ verdict: 'fail', complaints: ['clash'] }, { clash: 80, tame: 80, excited: 90 }),
      graded({ verdict: 'pass', complaints: ['tame'], excitement: 'fine' }, { tame: 80, excited: 30 }),
      graded({ verdict: 'pass', complaints: [], excitement: 'fine' }, { clash: 80, excited: 10 }),
      graded({ verdict: 'pass', complaints: ['impossible'], excitement: 'excited' }, { excited: 30 }),
      // Not asked what is wrong with it
      graded({ verdict: 'fail' }, { clash: 80 }),
    ]).split('\n')).toEqual([
      'pieces that do not go together: caught 1 of 1, false alarms 1 of 3.',
      'cannot be worn like that: caught 0 of 1, false alarms 0 of 3.',
      'not as bold as asked: caught 1 of 1, false alarms 1 of 3.',
      'does not suit the plan: caught 0 of 0, false alarms 0 of 4.',
      'anything wrong: caught 2 of 3, false alarms 1 of 1.',
      'exciting above fine: right for 1.5 of 2 pairs.',
    ]);
  });
});
