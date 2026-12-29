import type { WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from '../../domain';
import { canBeWornTogether, isPants, isSkort } from '../../domain/outfitChecks';

/** A way to wear a piece that it was not made for, and the pieces of this wardrobe that could be worn so. */
export interface WayToWear {
  how: string;
  items: WardrobeItem[];
  /** The pieces that it could go over, when only some will do. */
  over: WardrobeItem[];
}

interface Idea {
  how: string;
  /** The temperatures that it suits, in °F. */
  from?: number;
  to?: number;
  suits: (item: WardrobeItem) => boolean;
  /** One, unless the idea needs more pieces of the same kind. */
  piecesNeeded?: number;
  /** Set when it only looks right over some pieces. */
  goesOver?: (item: WardrobeItem) => boolean;
}

const DELICATE: WardrobeFabricOption[] = ['silk', 'satin', 'chiffon', 'lace', 'acetate', 'leather', 'suede'];
const BELOW_THE_KNEE: WardrobeSilhouetteOption[] = ['midi', 'tea-length', '7/8-length', 'ankle-length', 'maxi', 'floor-length', 'full-length'];
const TO_THE_HIP_OR_LONGER: WardrobeSilhouetteOption[] = ['hip-length', 'mid-thigh', 'long'];

const hasShape = ({ silhouettes }: WardrobeItem, ...shapes: WardrobeSilhouetteOption[]): boolean =>
  shapes.some(shape => silhouettes?.includes(shape));
const isDelicate = ({ fabrics }: WardrobeItem): boolean => DELICATE.some(fabric => fabrics?.includes(fabric));
const isSheer = ({ sheerness }: WardrobeItem): boolean => sheerness === 'sheer' || sheerness === 'semi-sheer';
const isRoomy = ({ fit }: WardrobeItem): boolean => fit === 'relaxed' || fit === 'oversized';

// "alone" pieces are left out of the ideas that need another top
const isShirt = (item: WardrobeItem): boolean =>
  item.category === 'Tops' && item.layering !== 'alone' && (item.subCategory === 'Button-Ups' || hasShape(item, 'collared'));
const isFittedTop = (item: WardrobeItem): boolean =>
  item.category === 'Tops' && item.layering !== 'alone' && item.layering !== 'under' && /\b(corset|bustier|cami(sole)?|tank)\b/i.test(item.title);
const isTee = (item: WardrobeItem): boolean =>
  item.category === 'Tops' && item.subCategory === 'Tees' && item.layering !== 'alone' && item.layering !== 'under' && !hasShape(item, 'long-sleeve');
const isKnit = (item: WardrobeItem): boolean => item.subCategory === 'Sweaters' && item.layering !== 'alone';
const isCardigan = (item: WardrobeItem): boolean => isKnit(item) && /cardigan/i.test(item.title);
const isNarrowPants = (item: WardrobeItem): boolean =>
  item.category === 'Bottoms' && hasShape(item, 'straight-leg', 'tapered-leg', 'skinny-leg') && !hasShape(item, 'wide-leg', 'mini');
const isScarf = ({ subCategory, title }: WardrobeItem): boolean => subCategory === 'Scarf' && !/infinity|snood/i.test(title);

const IDEAS: Idea[] = [
  {
    how: 'as a headscarf, knotted at the nape, with no hat',
    from: 33,
    to: 80,
    suits: item => isScarf(item) && item.warmth !== 'warm',
  },
  {
    how: 'over the coat, across the front of the neck with both ends thrown behind like a cape',
    to: 50,
    suits: item => isScarf(item) && item.warmth !== 'lightweight',
  },
  {
    how: 'as a wide sash at the waist, over a shirt or dress',
    from: 33,
    suits: item => isScarf(item) && item.warmth === 'lightweight',
  },
  {
    how: 'only the top three buttons fastened and the ones below undone, so that it opens in an upside-down V over a high waist, with a slim top under it if it is sheer',
    from: 60,
    to: 85,
    suits: item => isShirt(item) && item.layering !== 'under' && !hasShape(item, 'cropped'),
  },
  {
    how: 'tied by its sleeves at the waist as an overskirt over pants, with another top on',
    from: 33,
    to: 85,
    suits: item => isShirt(item) && hasShape(item, 'long-sleeve') && hasShape(item, ...TO_THE_HIP_OR_LONGER),
  },
  {
    how: 'back to front, buttoned down the back, over a slim top if it is sheer',
    from: 33,
    to: 80,
    suits: item => isShirt(item) && !hasShape(item, 'cropped') && (isRoomy(item) || item.fit === 'regular'),
  },
  {
    how: 'diagonally across the body over a slim top, with the sleeves knotted at the hip',
    from: 33,
    to: 65,
    suits: item => isKnit(item) && item.layering !== 'under' && !isSheer(item) && !hasShape(item, 'cropped'),
  },
  {
    how: 'back to front over a slim top, buttoned down the back',
    to: 65,
    suits: item => isCardigan(item) && !/\bzip|open.front/i.test(`${item.title} ${item.description ?? ''}`),
  },
  {
    how: 'upside down over a slim top, so that the hem becomes a big collar, only if it is soft and drapey',
    from: 33,
    to: 65,
    suits: item => isCardigan(item) && isRoomy(item),
  },
  {
    how: 'gathered to one side at the waist with a hidden safety pin',
    to: 60,
    suits: item => isKnit(item) && isRoomy(item) && !isCardigan(item) && !isSheer(item) && !hasShape(item, 'cropped'),
  },
  {
    how: 'pinned up at one hip with a hidden safety pin, so that the pants under it show',
    from: 10,
    to: 65,
    suits: item =>
      item.subCategory === 'Skirt' && hasShape(item, ...BELOW_THE_KNEE) && item.fit !== 'slim' && !isSheer(item) && !isDelicate(item),
    goesOver: isNarrowPants,
  },
  {
    how: 'over a shirt, whose collar and sleeves show',
    from: 45,
    to: 85,
    suits: isFittedTop,
    goesOver: isShirt,
  },
  {
    how: 'over a long-sleeved shirt, whose collar, cuffs and hem show',
    from: 45,
    to: 75,
    suits: isTee,
    goesOver: item => isShirt(item) && hasShape(item, 'long-sleeve'),
  },
  {
    how: 'as an extra layer over pants, which show below it',
    from: 10,
    to: 70,
    suits: item => item.subCategory === 'Skirt' && hasShape(item, 'mini', 'mid-thigh', 'knee-length') && !isSkort(item),
    goesOver: item => isPants(item) && !hasShape(item, 'mini'),
  },
  {
    how: 'two of them crossed over each other at the waist, over a closed coat or knit that has no belt of its own',
    to: 60,
    suits: item => item.subCategory === 'Belt',
    piecesNeeded: 2,
  },
  {
    how: 'with the collar up, held closed at the neck as a funnel, over a top without a collar',
    from: 45,
    to: 65,
    suits: item => item.subCategory === 'Blazer' && hasShape(item, 'lapel') && !isDelicate(item),
  },
];

const PIECES_NAMED = 3;
/** For a request that does not say. Mild enough to leave out what only suits heat or cold. */
const USUAL_FAHRENHEIT = 60;

interface Occasion {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  prompt?: string;
}

/**
 * Up to `count` ideas that this wardrobe and the weather allow, different ones each time. The AI does not look for
 * them by itself: asked to wear a piece in another way, it did so in none of 134 outfits.
 */
export function pickWaysToWear({ wardrobe, selectedItems, prompt = '' }: Occasion, count: number): WayToWear[] {
  const fahrenheit = readFahrenheit(prompt) ?? USUAL_FAHRENHEIT;
  const candidates = wardrobe.filter(
    item => item.comfort !== 'few-minutes' && canBeWornTogether([...new Set([...selectedItems, item])])
  );
  const possible = IDEAS.filter(({ from = -Infinity, to = Infinity }) => fahrenheit >= from && fahrenheit <= to)
    .map(idea => ({ ...idea, items: candidates.filter(idea.suits), over: candidates.filter(item => idea.goesOver?.(item)) }))
    .filter(({ items, over, piecesNeeded = 1, goesOver }) => items.length >= piecesNeeded && (!goesOver || over.length > 0));
  return pickRandom(possible, count).map(({ how, items, over }) => ({
    how,
    items: pickRandom(items, PIECES_NAMED),
    over: pickRandom(over, PIECES_NAMED),
  }));
}

/** From the words that the outfit form writes. */
function readFahrenheit(prompt: string): number | undefined {
  const [, degrees, unit] = /Temperature: (-?\d+)°([FC])/.exec(prompt) ?? [];
  if (!degrees) return undefined;
  return unit === 'C' ? (Number(degrees) * 9) / 5 + 32 : Number(degrees);
}

const pickRandom = <T>(choices: T[], count: number): T[] =>
  choices
    .map(choice => ({ choice, order: Math.random() }))
    .toSorted((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ choice }) => choice);
