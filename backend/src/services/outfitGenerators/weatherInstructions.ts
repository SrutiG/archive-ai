import { COATS, findWarmthNeeded } from '../../domain/coldWeather';
import { HOT } from '../../domain/hotWeather';
import { readFahrenheit } from '../../domain/requestedTemperature';
import type { OutfitBrief } from './outfitGenerator';
import { section } from './promptSection';

/**
 * Only sent when it may be hot. Next to the instructions for the cold, "one layer only" could make cold-weather outfits
 * lighter.
 */
const HEAT_INSTRUCTIONS = [
  'These come before everything above about layers, variety, formality and boldness. They apply from the temperatures they name.',
  '- From 80°F, no clothes in wool, leather or anything marked warm. Shoes and bags in leather are fine. "All-season" does not make a piece light enough: its fabric and warmth decide.',
  '- From 90°F, one layer only on the upper body: one sleeveless or short-sleeved top, or one dress. No second top, open shirt, vest, blazer or jacket. A long-sleeved shirt only if it is loose and thin, or worn with the arms out of its sleeves.',
  '- From 90°F, shorts, a skirt or a dress in most outfits. Long pants in at most two outfits of the set, and only loose, thin ones in linen or another airy fabric. No tights or boots: sandals first, then light, low shoes.',
  '- From 90°F, an idea still shows, without adding clothes: how the one top or skirt is tied, buttoned or worn, its cut, color or pattern, an unexpected pair of shoes, or jewelry, a belt, a thin scarf in the hair or a sun hat.',
];

/** Also sent when the form gives no temperature, because the person may have written one in their own words. */
export function describeHeat(prompt?: string): string {
  const fahrenheit = readFahrenheit(prompt);
  return fahrenheit === undefined || fahrenheit >= HOT ? section('In hot weather', HEAT_INSTRUCTIONS) : '';
}

/** The same count as in the code that checks the answer. "Warm enough" alone gave two hoodies at 38°F. */
export function describeWarmthNeeded({ prompt, wardrobe }: OutfitBrief): string {
  const fahrenheit = readFahrenheit(prompt);
  const needed = fahrenheit === undefined ? undefined : findWarmthNeeded(wardrobe, fahrenheit);
  if (!needed) return '';
  return section('Warm enough for this weather', [
    'This comes before boldness and variety, and before what is said above about a hoodie in place of a coat.',
    `Add up the warmth of every top, dress and piece of outerwear in an outfit: 1 for lightweight, 2 for medium or when it does not say, 3 for warm. Every outfit has at least ${needed.points}. A piece that is tied on or worn without its sleeves on the arms counts for nothing.`,
    needed.coat ? `Every outfit has ${COATS[needed.coat].name} on top. A hoodie, blazer or vest is not one, but goes well under it.` : '',
    'A rain jacket or other thin shell hardly warms, so wear a warm sweater and one more top or knit under it.',
  ]);
}
