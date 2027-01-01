import type { WardrobeItem } from '../domain';
import { addGuides, canBeWornLike, explainWorn, findWaysToWear, isAsBoldAs } from '../services/outfitGenerators/waysToWear';

const item = (id: string, category: string, details: Partial<WardrobeItem> = {}): WardrobeItem => ({
  id,
  title: id,
  category,
  createdAt: '2026-01-01T00:00:00Z',
  ...details,
});

const PUFFER = item('Long Puffer', 'Outerwear', { subCategory: 'Coat', warmth: 'warm' });
const HOODIE = item('Fleece Hoodie', 'Outerwear', { subCategory: 'Jacket', warmth: 'medium', silhouettes: ['hooded', 'waist-length', 'long-sleeve'] });
const CAP = item('Cap', 'Accessories', { subCategory: 'Baseball Cap' });
const EARMUFFS = item('Earmuffs', 'Accessories', { subCategory: 'Earmuffs' });
const SILK_SCARF = item('Silk Scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['silk'], warmth: 'lightweight', description: '50 x 50 cm' });
const WOOL_SCARF = item('Wool Scarf', 'Accessories', { subCategory: 'Scarf', fabrics: ['wool'], warmth: 'warm' });
const SWEATSHIRT = item('Sweatshirt', 'Tops', { subCategory: 'Sweaters', fit: 'relaxed', silhouettes: ['crew-neck', 'long-sleeve'] });
const TANK = item('Tank', 'Tops', { subCategory: 'Tanks & Camis', fit: 'slim', fabrics: ['synthetic'], silhouettes: ['cropped', 'sleeveless'] });
const CORSET = item('Corset Tank', 'Tops', { ...TANK, id: 'Corset Tank', title: 'Corset Tank' });
const SANDALS = item('Sandals', 'Shoes', { subCategory: 'Sandals' });
const SHORTS = item('Linen Shorts', 'Bottoms', { subCategory: 'Shorts', silhouettes: ['mini'] });
const SLIM_TEE = item('Baby Tee', 'Tops', { subCategory: 'Tees', fit: 'slim', fabrics: ['synthetic'], silhouettes: ['cropped', 'crew-neck', 'short-sleeve'] });
const RIBBED_TOP = item('Ribbed Top', 'Tops', { fit: 'slim', fabrics: ['knit'], silhouettes: ['hip-length', 'crew-neck', 'short-sleeve'] });
const FULL_SKIRT = item('Full Skirt', 'Bottoms', { subCategory: 'Skirt', fabrics: ['cotton'], warmth: 'lightweight', silhouettes: ['maxi', 'a-line'] });

const namesFor = (wardrobe: WardrobeItem[], fahrenheit: number): string[] =>
  findWaysToWear({ wardrobe, selectedItems: [], prompt: `Temperature: ${fahrenheit}°F`, seenOutfits: [], onlyLikesBlack: false, boldness: 'surprise' }).map(({ name }) => name);

describe('ideas for all-day clothes in the cold and the heat', () => {
  it.each([
    ['a hoodie worn only by its hood', [HOODIE, PUFFER], 20],
    ['a cap over a hood', [CAP, HOODIE], 30],
    ['a scarf as a headscarf', [SILK_SCARF, EARMUFFS], 20],
    ['a corset over a sweatshirt', [CORSET, SWEATSHIRT], 30],
    ['a scarf crossed over the chest', [WOOL_SCARF, SWEATSHIRT], 30],
    ['a long skirt as loose pants', [FULL_SKIRT], 95],
    ['sandals laced up the leg', [SANDALS, SHORTS], 95],
    ['a scarf under a cap', [SILK_SCARF, CAP], 95],
    ['a tee as a strapless top', [SLIM_TEE], 95],
    ['a hem pulled through the neckline', [RIBBED_TOP], 95],
    ['a small scarf hanging at one hip', [SILK_SCARF, SHORTS], 95],
  ])('finds %s, and not in the opposite weather', (name, wardrobe, fahrenheit) => {
    expect(namesFor(wardrobe, fahrenheit)).toContain(name);
    expect(namesFor(wardrobe, fahrenheit < 60 ? 95 : 20)).not.toContain(name);
  });

  it.each([
    ['a heavy hoodie', 'a hoodie worn only by its hood', [{ ...HOODIE, warmth: 'warm' as const }, PUFFER], 20],
    ['a soft tank', 'a corset over a sweatshirt', [TANK, SWEATSHIRT], 30],
    ['a skirt with a slit', 'a long skirt as loose pants', [{ ...FULL_SKIRT, description: 'With a small slit' }], 95],
    ['a cropped top', 'a hem pulled through the neckline', [SLIM_TEE], 95],
  ])('does not use %s for "%s"', (...[, name, wardrobe, fahrenheit]) => {
    expect(namesFor(wardrobe, fahrenheit)).not.toContain(name);
  });

  it('tells a cap over a hood from a scarf worn as one', () => {
    expect(canBeWornLike({ item: CAP, how: 'Wear it over the hood, with the brim in front' })).toBe(true);
    expect(isAsBoldAs('balanced', { items: [CAP, HOODIE], worn: [{ itemId: CAP.id, how: 'Wear it over the hood, with the brim in front' }] })).toBe(true);
    expect(canBeWornLike({ item: SILK_SCARF, how: 'Wear it over your head like a hood' })).toBe(false);
  });

  it('shows how to lace sandals, step by step', () => {
    const how = 'Thread a long ribbon through the straps, cross it up each calf, and tie it below the knee';
    expect(addGuides([{ itemId: SANDALS.id, how }], [SANDALS])).toEqual([{ itemId: SANDALS.id, how, guide: 'laced-sandals' }]);
  });

  it('counts a headscarf under earmuffs as one bold idea, tied under the chin', () => {
    const how = 'Wear it as a headscarf, knotted under your chin, with the earmuffs over it';
    expect(isAsBoldAs('surprise', { items: [SILK_SCARF, EARMUFFS], worn: [{ itemId: SILK_SCARF.id, how }] })).toBe(false);
    expect(explainWorn([{ item: SILK_SCARF, how }])[0]).toContain('Put the earmuffs on last.');
  });
});
