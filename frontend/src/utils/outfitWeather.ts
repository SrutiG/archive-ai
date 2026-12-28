import type { WardrobeItem } from '../App';

/** In °F. Between these, an outfit needs neither a coat nor bare arms. */
const COLD_BELOW = 50;
const COOL_BELOW = 65;
const HOT_ABOVE = 75;

/** Whether an outfit suits a temperature, as far as its layers tell. */
export function suitsTemperature(items: WardrobeItem[], fahrenheit: number): boolean {
  const outerwear = items.filter(({ category }) => category === 'Outerwear');
  const layers = items.filter(({ category }) => category === 'Outerwear' || category === 'Tops');
  if (fahrenheit < COLD_BELOW) return outerwear.some(({ warmth }) => warmth === 'warm' || warmth === 'medium');
  if (fahrenheit < COOL_BELOW) return outerwear.length > 0 || layers.some(({ warmth }) => warmth === 'warm' || warmth === 'medium');
  if (fahrenheit <= HOT_ABOVE) return layers.every(({ warmth }) => warmth !== 'warm');
  return outerwear.length === 0 && layers.every(({ warmth }) => warmth !== 'warm' && warmth !== 'medium');
}
