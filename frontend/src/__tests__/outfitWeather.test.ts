import { expect, it } from 'vitest';
import type { WardrobeItem } from '../App';
import { suitsTemperature } from '../utils/outfitWeather';
import { wardrobeItem } from './fakeServer';

const piece = (category: string, warmth?: string) => wardrobeItem(category, category, category, { warmth }) as WardrobeItem;

const THIN_TOP = piece('Tops', 'lightweight');
const [THIN_JACKET, WARM_COAT] = [piece('Outerwear', 'lightweight'), piece('Outerwear', 'warm')];

it.each([
  { fahrenheit: 40, items: [THIN_TOP, WARM_COAT], suits: true },
  { fahrenheit: 40, items: [THIN_TOP, THIN_JACKET], suits: false },
  { fahrenheit: 58, items: [THIN_TOP, THIN_JACKET], suits: true },
  { fahrenheit: 58, items: [THIN_TOP], suits: false },
  { fahrenheit: 70, items: [THIN_TOP, WARM_COAT], suits: false },
  { fahrenheit: 85, items: [THIN_TOP], suits: true },
  { fahrenheit: 85, items: [THIN_TOP, THIN_JACKET], suits: false },
])('knows which layers suit $fahrenheit°F', ({ fahrenheit, items, suits }) => {
  expect(suitsTemperature(items, fahrenheit)).toBe(suits);
});
