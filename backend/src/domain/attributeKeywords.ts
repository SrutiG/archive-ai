import { CLOTHS, COLORS, FITS, PATTERNS, SHEERNESSES, SILHOUETTES } from './attributeOptions';

type Keywords<Option extends string> = Partial<Record<Option, string[]>>;

/** Finds the options that a text names, in the order it names them. */
type OptionFinder<Option extends string> = (text: string) => Option[];

/** Other words for an option. The option's own name always counts, so it is not repeated here. */
const COLOR_KEYWORDS: Keywords<(typeof COLORS)[number]> = {
  black: ['ebony'],
  white: ['off white'],
  gray: ['grey'],
  navy: ['navy blue'],
  blue: ['azure', 'cobalt'],
  teal: ['teal blue'],
  turquoise: ['turquoise blue'],
  emerald: ['emerald green'],
  mint: ['mint green'],
  sage: ['sage green'],
  forest: ['forest green'],
  lime: ['lime green'],
  olive: ['olive green'],
  burgundy: ['burgundy red'],
  pink: ['blush'],
  rose: ['rose pink'],
  coral: ['coral pink'],
  salmon: ['salmon pink'],
  mustard: ['mustard yellow'],
  chocolate: ['chocolate brown'],
  gold: ['rose gold'],
  cream: ['cream white', 'parchment'],
  ivory: ['ivory white'],
  charcoal: ['charcoal gray', 'charcoal grey'],
  slate: ['slate gray', 'slate grey'],
  multicolor: ['multicolour', 'multicolored', 'multicoloured'],
};

const FABRIC_KEYWORDS: Keywords<(typeof CLOTHS)[number]> = {
  knit: ['knitted'],
  rayon: ['viscose'],
  tencel: ['lyocell'],
  synthetic: ['spandex', 'elastane'],
  'faux-fur': ['fake fur'],
  'faux-leather': ['vegan leather', 'imitation leather', 'pu leather'],
};

const PATTERN_KEYWORDS: Keywords<(typeof PATTERNS)[number]> = {
  solid: ['plain'],
  striped: ['stripe', 'stripes'],
  plaid: ['tartan'],
  check: ['checked', 'checkered', 'gingham'],
  floral: ['flower', 'flowers'],
  animal: ['animal print', 'leopard', 'zebra', 'snake', 'tiger', 'cheetah'],
  'polka-dot': ['polka dots', 'dots', 'dotted'],
  geometric: ['zigzag', 'chevron'],
  textured: ['ribbed'],
};

const FIT_KEYWORDS: Keywords<(typeof FITS)[number]> = {
  'second-skin': ['bodycon', 'body hugging', 'skin tight'],
  slim: ['fitted', 'close fitting'],
  relaxed: ['loose'],
  oversized: ['oversize', 'baggy', 'roomy'],
  tailored: ['structured'],
};

const SILHOUETTE_KEYWORDS: Keywords<(typeof SILHOUETTES)[number]> = {
  turtleneck: ['turtle neck'],
  'v-neck': ['vneck'],
  'crew-neck': ['crewneck', 'round neck'],
  'off-the-shoulder': ['off shoulder'],
  'halter-neck': ['halter'],
  'cowl-neck': ['cowl'],
  hooded: ['with hood'],
  collared: ['with collar'],
  lapel: ['lapels', 'blazer'],
  'long-sleeve': ['long sleeves', 'long sleeved'],
  'short-sleeve': ['short sleeves', 'short sleeved'],
  sleeveless: ['tank'],
  cropped: ['crop'],
  midi: ['mid length'],
  'ankle-length': ['ankle'],
  '7/8-length': ['7/8'],
  '3/4-length': ['3/4'],
  'straight-leg': ['straight'],
  'high-rise': ['high waisted'],
  'mid-rise': ['mid waisted'],
  'low-rise': ['low waisted'],
  // Only with the garment, because skirts and sleeves can be flared, and belts skinny
  'flared-leg': ['flare leg', 'flared pants', 'flare pants', 'flared trousers', 'flare trousers', 'flared jeans', 'flare jeans'],
  'skinny-leg': ['skinny pants', 'skinny trousers', 'skinny jeans'],
  'tapered-leg': ['tapered'],
  bootcut: ['boot cut'],
  'barrel-leg': ['barrel legs', 'barrel cut', 'balloon leg', 'balloon legs'],
  'spaghetti-strap': ['spaghetti straps', 'thin straps'],
  'thick-strap': ['thick straps', 'wide strap', 'wide straps'],
  racerback: ['racer back'],
  'one-shoulder': ['one shouldered'],
  strapless: ['bandeau', 'tube top'],
  'cap-sleeve': ['cap sleeves'],
  '3/4-sleeve': ['3/4 sleeves', 'three quarter sleeve', 'three quarter sleeves'],
  bodycon: ['body con'],
  column: ['sheath'],
  'flat-heel': ['flat heels', 'flat heeled'],
  'low-heel': ['low heels', 'low heeled', 'kitten heel', 'kitten heels'],
  'mid-heel': ['mid heels', 'mid heeled'],
  'high-heel': ['high heels', 'high heeled', 'stiletto', 'stilettos'],
  platform: ['platforms'],
  'over-the-knee': ['over knee', 'thigh high'],
};

export const findColors = optionFinder(COLORS, COLOR_KEYWORDS);
export const findFabrics = optionFinder(CLOTHS, FABRIC_KEYWORDS);
export const findPatterns = optionFinder(PATTERNS, PATTERN_KEYWORDS);
export const findFits = optionFinder(FITS, FIT_KEYWORDS);
export const findSheernesses = optionFinder(SHEERNESSES, { sheer: ['see through', 'transparent'] });
export const findSilhouettes = optionFinder(SILHOUETTES, SILHOUETTE_KEYWORDS);

/** Makes a finder for a list of options, given the other words that people use for each. */
export function optionFinder<Option extends string>(
  options: readonly Option[],
  keywords: Keywords<Option>
): OptionFinder<Option> {
  const optionByPhrase = new Map<string, Option>();
  for (const option of options) {
    // "Other" in a sentence is an ordinary word, not one of our options
    if (option === 'other') continue;
    for (const phrase of [option, ...(keywords[option] ?? [])]) {
      optionByPhrase.set(withSpaces(phrase), option);
    }
  }

  // Longest first, so that "olive green" is read as olive and not as olive and green
  const phrases = [...optionByPhrase.keys()].sort((a, b) => b.length - a.length);
  const anyPhrase = new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'g');

  return text => {
    const found = withSpaces(text).match(anyPhrase) ?? [];
    return [...new Set(found.map(phrase => optionByPhrase.get(phrase)!))];
  };
}

/** Shops write "v-neck", "V neck" and "v_neck" for the same thing. */
function withSpaces(text: string): string {
  return text.toLowerCase().replace(/[-_\s]+/g, ' ');
}
