import type { WardrobeItem } from '../domain';
import { isWarmEnough } from '../domain/coldWeather';

const item = (title: string, details: Partial<WardrobeItem>): WardrobeItem => ({
  id: title, title, category: 'Tops', createdAt: '2026-01-01T00:00:00Z', ...details,
});
const TEE = item('Long-sleeved tee', { warmth: 'lightweight', silhouettes: ['long-sleeve'] });
const TANK = item('Tank', { warmth: 'lightweight', silhouettes: ['sleeveless'] });
const SHORT_SLEEVED_SHIRT = item('Short-sleeved shirt', { warmth: 'lightweight', silhouettes: ['short-sleeve'] });
const SWEATER = item('Sweater', { warmth: 'warm', silhouettes: ['long-sleeve'] });
const HOODIE = item('Zip hoodie', { category: 'Outerwear', warmth: 'warm' });
const THIN_HOODIE = item('Thin hoodie', { category: 'Outerwear', warmth: 'medium' });
const RAIN_JACKET = item('Rain jacket', { category: 'Outerwear', warmth: 'lightweight' });
const PUFFER = item('Puffer', { category: 'Outerwear', warmth: 'warm' });
const LEATHER_JACKET = item('Leather jacket', { category: 'Outerwear', warmth: 'medium', silhouettes: ['hip-length'] });
const FLEECE = item('Fleece jacket', { category: 'Outerwear', warmth: 'warm', silhouettes: ['hip-length'] });
const LINED_TRENCH = item('Lined trench', { category: 'Outerwear', subCategory: 'Trench', warmth: 'warm', silhouettes: ['knee-length'] });
const WOOL_COAT = item('Wool coat', { category: 'Outerwear', warmth: 'warm', silhouettes: ['knee-length'] });
const WARDROBE = [TEE, TANK, SHORT_SLEEVED_SHIRT, SWEATER, HOODIE, THIN_HOODIE, RAIN_JACKET, PUFFER, LEATHER_JACKET, FLEECE, LINED_TRENCH, WOOL_COAT];

const isWarm = (items: WardrobeItem[], fahrenheit: number, wardrobe = WARDROBE) => isWarmEnough({ items, worn: [] }, fahrenheit, wardrobe);

describe('whether an outfit is warm enough', () => {
  it('needs a coat over the hoodies near freezing', () => {
    expect(isWarm([TEE, THIN_HOODIE, HOODIE], 38)).toBe(false);
    expect(isWarm([TEE, THIN_HOODIE, PUFFER], 38)).toBe(true);
  });

  it('needs a sweater and two tops under a rain jacket when it is cold', () => {
    expect(isWarm([TEE, SHORT_SLEEVED_SHIRT, RAIN_JACKET], 45)).toBe(false);
    expect(isWarm([TEE, SWEATER, RAIN_JACKET], 45)).toBe(false);
    expect(isWarm([TEE, SHORT_SLEEVED_SHIRT, SWEATER, RAIN_JACKET], 45)).toBe(true);
  });

  it('needs more than a thin shell at 40°F and below', () => {
    expect(isWarm([TEE, SHORT_SLEEVED_SHIRT, SWEATER, RAIN_JACKET], 38)).toBe(false);
    expect(isWarm([TEE, SWEATER, LEATHER_JACKET], 38)).toBe(true);
  });

  it('needs a warm coat when it freezes', () => {
    expect(isWarm([TEE, SWEATER, HOODIE, LEATHER_JACKET], 30)).toBe(false);
    expect(isWarm([TEE, SWEATER, FLEECE], 30)).toBe(true);
  });

  it('needs a heavy coat well below freezing, however many layers are under a short one', () => {
    expect(isWarm([TEE, SWEATER, HOODIE, FLEECE], -5)).toBe(false);
    expect(isWarm([TEE, SWEATER, HOODIE, FLEECE], 20)).toBe(false);
    expect(isWarm([TEE, SWEATER, HOODIE, LINED_TRENCH], -5)).toBe(false);
    expect(isWarm([TEE, SWEATER, FLEECE, PUFFER], -5)).toBe(true);
    expect(isWarm([TEE, SWEATER, HOODIE, WOOL_COAT], -5)).toBe(true);
  });

  it('asks for the heaviest coat that the wardrobe has', () => {
    const wardrobe = [TEE, SWEATER, HOODIE, FLEECE, RAIN_JACKET];
    expect(isWarm([TEE, SWEATER, HOODIE, FLEECE], -5, wardrobe)).toBe(true);
    expect(isWarm([TEE, SWEATER, HOODIE, RAIN_JACKET], -5, wardrobe)).toBe(false);
  });

  it('does not count a sweater that is tied around the waist', () => {
    const worn = [{ itemId: SWEATER.id, how: 'Tie the sleeves at your waist as an overskirt' }];
    expect(isWarmEnough({ items: [TEE, SHORT_SLEEVED_SHIRT, SWEATER, RAIN_JACKET], worn }, 45, WARDROBE)).toBe(false);
  });

  it('needs sleeves or something warmer on a cool day', () => {
    expect(isWarm([TANK, SHORT_SLEEVED_SHIRT], 62)).toBe(false);
    expect(isWarm([TANK, TEE], 62)).toBe(true);
    expect(isWarm([TANK, SHORT_SLEEVED_SHIRT], 70)).toBe(true);
  });

  it('needs more than a sweatshirt below 55°F', () => {
    expect(isWarm([TEE, THIN_HOODIE], 54)).toBe(false);
    expect(isWarm([TEE, THIN_HOODIE, RAIN_JACKET], 54)).toBe(true);
  });

  it('asks a wardrobe with few warm layers for the most it can do', () => {
    const wardrobe = [TEE, THIN_HOODIE, RAIN_JACKET];
    expect(isWarm([TEE, THIN_HOODIE], 38, wardrobe)).toBe(false);
    expect(isWarm(wardrobe, 38, wardrobe)).toBe(true);
  });

  it('accepts what there is when the wardrobe has nothing warmer', () => {
    expect(isWarm([TEE, RAIN_JACKET], 38, [TEE, RAIN_JACKET])).toBe(true);
  });
});
