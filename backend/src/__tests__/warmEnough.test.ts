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
const WARDROBE = [TEE, TANK, SHORT_SLEEVED_SHIRT, SWEATER, HOODIE, THIN_HOODIE, RAIN_JACKET, PUFFER];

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
