import type { WardrobeColorOption, WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from '../../domain';
import { canBeWornTogether, isPants, isSkort, layersPieceWornAlone } from '../../domain/outfitChecks';

/** An idea for an outfit, and the pieces of this wardrobe that could show it. */
export interface WayToWear {
  how: string;
  pieces: PieceToWear[];
  /** True when the idea is in which pieces go together, and each is worn the usual way. */
  isCombination: boolean;
}

export interface PieceToWear {
  item: WardrobeItem;
  /** The pieces that it goes with, when only some will do. */
  goesWith: WardrobeItem[];
}

interface Idea {
  how: string;
  /** The temperatures that it suits, in °F. */
  from?: number;
  to?: number;
  suits: (item: WardrobeItem) => boolean;
  /** One, unless the idea needs more pieces of the same kind. */
  piecesNeeded?: number;
  /** Set when it only looks right with some pieces. */
  goesWith?: (other: WardrobeItem, item: WardrobeItem) => boolean;
}

const DELICATE: WardrobeFabricOption[] = ['silk', 'satin', 'chiffon', 'lace', 'acetate', 'leather', 'suede'];
const SHINY: WardrobeFabricOption[] = ['silk', 'satin', 'acetate', 'leather', 'faux-leather', 'patent-leather'];
const FUZZY: WardrobeFabricOption[] = ['wool', 'cashmere', 'velvet', 'fleece', 'shearling', 'faux-fur'];
const BELOW_THE_KNEE: WardrobeSilhouetteOption[] = ['midi', 'tea-length', '7/8-length', 'ankle-length', 'maxi', 'floor-length', 'full-length'];
const TO_THE_HIP_OR_LONGER: WardrobeSilhouetteOption[] = ['hip-length', 'mid-thigh', 'long'];
const TO_THE_WAIST: WardrobeSilhouetteOption[] = ['cropped', 'waist-length'];
const LONG_COAT: WardrobeSilhouetteOption[] = ['knee-length', 'long', ...BELOW_THE_KNEE];

/** Shades that look like one color when they are worn at both ends of an outfit. Neutrals are too common to notice. */
const COLOR_FAMILIES: WardrobeColorOption[][] = [
  ['red', 'crimson'],
  ['burgundy', 'maroon'],
  ['purple', 'violet', 'eggplant', 'plum'],
  ['lilac', 'lavender'],
  ['green', 'emerald', 'forest', 'olive'],
  ['sage', 'mint'],
  ['blue', 'indigo'],
  ['teal', 'turquoise'],
  ['pink', 'rose', 'magenta', 'fuchsia'],
  ['yellow', 'mustard', 'gold'],
  ['orange', 'rust', 'terracotta'],
];
const DARK_COLORS: WardrobeColorOption[] = ['navy', 'eggplant', 'plum', 'burgundy', 'maroon', 'forest', 'chocolate', 'charcoal'];

const hasShape = ({ silhouettes }: WardrobeItem, ...shapes: WardrobeSilhouetteOption[]): boolean =>
  shapes.some(shape => silhouettes?.includes(shape));
const hasFabric = ({ fabrics }: WardrobeItem, choices: WardrobeFabricOption[]): boolean => choices.some(fabric => fabrics?.includes(fabric));
const isDelicate = (item: WardrobeItem): boolean => hasFabric(item, DELICATE);
const isSheer = ({ sheerness }: WardrobeItem): boolean => sheerness === 'sheer' || sheerness === 'semi-sheer';
const isRoomy = ({ fit }: WardrobeItem): boolean => fit === 'relaxed' || fit === 'oversized';
const isBlack = ({ colors }: WardrobeItem): boolean => colors?.[0] === 'black';
/** Black over black hides where one piece ends and the other starts. */
const standsOutFrom = ({ colors }: WardrobeItem, other: WardrobeItem): boolean => colors?.[0] !== other.colors?.[0];

const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';
// "alone" pieces are left out of the ideas that need another top
const isShirt = (item: WardrobeItem): boolean =>
  isTop(item) && item.layering !== 'alone' && (item.subCategory === 'Button-Ups' || hasShape(item, 'collared'));
const isFittedTop = (item: WardrobeItem): boolean =>
  isTop(item) && item.layering !== 'alone' && item.layering !== 'under' && /\b(corset|bustier|cami(sole)?|tank)\b/i.test(item.title);
const isTee = (item: WardrobeItem): boolean =>
  isTop(item) && item.subCategory === 'Tees' && item.layering !== 'alone' && item.layering !== 'under' && !hasShape(item, 'long-sleeve');
const isKnit = (item: WardrobeItem): boolean => item.subCategory === 'Sweaters' && item.layering !== 'alone';
const isCardigan = (item: WardrobeItem): boolean => isKnit(item) && /cardigan/i.test(item.title);
const isSlimTop = (item: WardrobeItem): boolean => isTop(item) && ['second-skin', 'slim', 'tailored'].includes(item.fit ?? '');
const isBlazer = ({ subCategory }: WardrobeItem): boolean => subCategory === 'Blazer';
/** Joggers and leggings are often someone's only narrow pants. Under a skirt or a blazer they look like a stand-in for them. */
const isSportswear = ({ subCategory, formalities }: WardrobeItem): boolean =>
  subCategory === 'Joggers' || subCategory === 'Leggings' || Boolean(formalities?.includes('athleisure'));
const isNarrowPants = (item: WardrobeItem): boolean =>
  item.category === 'Bottoms' &&
  !isSportswear(item) &&
  hasShape(item, 'straight-leg', 'tapered-leg', 'skinny-leg') &&
  !hasShape(item, 'wide-leg', 'mini');
const isDressyShorts = (item: WardrobeItem): boolean => item.subCategory === 'Shorts' && !isSportswear(item);
const isScarf = ({ subCategory, title }: WardrobeItem): boolean => subCategory === 'Scarf' && !/infinity|snood/i.test(title);

/** Each wears a piece in a way that it was not made for. */
const OTHER_WAYS: Idea[] = [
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
    goesWith: isNarrowPants,
  },
  {
    how: 'over a shirt, whose collar and sleeves show',
    from: 45,
    to: 85,
    suits: isFittedTop,
    goesWith: isShirt,
  },
  {
    how: 'over a long-sleeved shirt, whose collar, cuffs and hem show',
    from: 45,
    to: 75,
    suits: isTee,
    goesWith: item => isShirt(item) && hasShape(item, 'long-sleeve'),
  },
  {
    how: 'as an extra layer over pants, which show below it',
    from: 10,
    to: 70,
    suits: item => item.subCategory === 'Skirt' && hasShape(item, 'mini', 'mid-thigh', 'knee-length') && !isSkort(item),
    goesWith: item => isPants(item) && !isSportswear(item) && !hasShape(item, 'mini'),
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
    suits: item => isBlazer(item) && hasShape(item, 'lapel') && !isDelicate(item),
  },
  {
    how: 'folded into a flat, wide band around the waist and tied behind, like a cummerbund, over the closed coat',
    from: 33,
    to: 65,
    suits: item => isKnit(item) && !isRoomy(item) && !isSheer(item) && !hasShape(item, 'cropped'),
    goesWith: (coat, knit) => coat.subCategory === 'Trench' && !isDelicate(coat) && standsOutFrom(coat, knit),
  },
  {
    how: 'on top of the shirt or slim top, like a vest, and not under it',
    from: 45,
    to: 75,
    suits: item => isTop(item) && hasFabric(item, ['lace']) && hasShape(item, 'sleeveless', 'spaghetti-strap'),
    goesWith: (top, lace) => isSlimTop(top) && top.layering !== 'alone' && !isSheer(top) && hasShape(top, 'long-sleeve') && standsOutFrom(top, lace),
  },
  {
    how: 'unbuttoned halfway and pushed back off both shoulders, over the fitted tank or corset',
    from: 68,
    suits: item => isShirt(item) && isRoomy(item) && !hasShape(item, 'cropped'),
    goesWith: (tank, shirt) => isSlimTop(tank) && tank.subCategory === 'Tanks & Camis' && !isSheer(tank) && standsOutFrom(tank, shirt),
  },
  {
    how: 'with its collar pulled out flat on top of the blazer lapels, and its cuffs folded back over the sleeves',
    from: 45,
    to: 70,
    suits: item => isShirt(item) && hasShape(item, 'collared') && hasShape(item, 'long-sleeve'),
    goesWith: (blazer, shirt) => isBlazer(blazer) && hasShape(blazer, 'lapel') && standsOutFrom(blazer, shirt),
  },
];

/** Each puts pieces together in a way that is seen at first glance. */
const COMBINATIONS: Idea[] = [
  {
    how: 'the same color at both ends of the outfit, with only plain neutrals between them',
    suits: item => isTop(item) || item.category === 'Outerwear',
    goesWith: (shoes, item) =>
      shoes.category === 'Shoes' &&
      COLOR_FAMILIES.some(family => [shoes, item].every(({ colors }) => family.some(color => colors?.includes(color)))),
  },
  {
    how: 'two different dark colors side by side in place of black, with black shoes',
    suits: item => (isTop(item) || item.category === 'Outerwear') && isDark(item),
    goesWith: (bottom, item) => bottom.category === 'Bottoms' && isDark(bottom) && standsOutFrom(bottom, item),
  },
  {
    how: 'all black, with every texture different: fuzzy next to shiny, and a third that is smooth or matte',
    to: 65,
    suits: item => isKnit(item) && isBlack(item) && hasFabric(item, FUZZY),
    goesWith: bottom => bottom.category === 'Bottoms' && isBlack(bottom) && hasFabric(bottom, SHINY),
  },
  {
    how: 'stripes with stripes, all running the same way',
    from: 55,
    suits: item => isTop(item) && item.pattern === 'striped' && !isSheer(item),
    goesWith: (bottom, item) =>
      bottom.category === 'Bottoms' && bottom.pattern === 'striped' && Boolean(bottom.colors?.some(color => item.colors?.includes(color))),
  },
  {
    how: 'all the volume on top, and slim legs in the tall boots: a short skirt or shorts with tights, never joggers',
    to: 65,
    suits: item => /\b(balloon|puff|bishop)/i.test(item.title) || (item.category === 'Outerwear' && item.fit === 'oversized'),
    goesWith: boots => boots.category === 'Shoes' && hasShape(boots, 'knee-high', 'over-the-knee'),
  },
  {
    how: 'the short jacket open over the longer blazer, so that the lapels and hem of the blazer show',
    from: 40,
    to: 60,
    suits: item => item.subCategory === 'Jacket' && hasShape(item, ...TO_THE_WAIST) && !hasShape(item, 'hooded'),
    goesWith: (blazer, item) =>
      isBlazer(blazer) && hasShape(blazer, ...TO_THE_HIP_OR_LONGER) && !/balloon|puff/i.test(blazer.title) && standsOutFrom(blazer, item),
  },
  {
    how: 'the leather jacket under the long coat, both open so that both show, over a sweater',
    from: 35,
    to: 50,
    suits: item => item.subCategory === 'Jacket' && hasFabric(item, ['leather', 'suede']),
    goesWith: coat =>
      coat.category === 'Outerwear' && coat.warmth === 'warm' && hasShape(coat, ...LONG_COAT) && !hasFabric(coat, ['leather', 'suede']),
  },
  {
    how: 'the sheer sleeves showing under the short ones, with the top one closed over the chest',
    from: 50,
    to: 75,
    suits: item => isTop(item) && isSheer(item) && item.layering !== 'alone' && item.fit === 'slim' && hasShape(item, 'long-sleeve'),
    goesWith: top => isTop(top) && top.layering !== 'alone' && !isSheer(top) && hasShape(top, 'short-sleeve') && top.pattern !== 'solid',
  },
  {
    how: 'the see-through skirt over the shorts or narrow trousers, with tights when it is cold',
    from: 33,
    suits: item => item.subCategory === 'Skirt' && isSheer(item) && hasShape(item, ...BELOW_THE_KNEE),
    goesWith: bottom => isDressyShorts(bottom) || isNarrowPants(bottom),
  },
];

function isDark({ colors }: WardrobeItem): boolean {
  return Boolean(colors?.[0] && DARK_COLORS.includes(colors[0]));
}

const PIECES_NAMED = 3;
/** For a request that does not say. Mild enough to leave out what only suits heat or cold. */
const USUAL_FAHRENHEIT = 60;

interface Occasion {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  prompt?: string;
}

/**
 * Up to `count` ideas that this wardrobe and the weather allow, different ones each time, and at least half of them
 * other ways to wear a piece when there are enough. The AI does not look for them by itself: asked to wear a piece in
 * another way, it did so in none of 134 outfits.
 */
export function pickWaysToWear(occasion: Occasion, count: number): WayToWear[] {
  const otherWays = pickRandom(findPossible(OTHER_WAYS, occasion, false), count);
  const mostCombinations = Math.max(Math.floor(count / 2), count - otherWays.length);
  const combinations = pickRandom(findPossible(COMBINATIONS, occasion, true), mostCombinations);
  return pickRandom([...otherWays.slice(0, count - combinations.length), ...combinations], count);
}

function findPossible(ideas: Idea[], { wardrobe, selectedItems, prompt = '' }: Occasion, isCombination: boolean): WayToWear[] {
  const fahrenheit = readFahrenheit(prompt) ?? USUAL_FAHRENHEIT;
  const canJoin = (...items: WardrobeItem[]) => canBeWornTogether([...new Set([...selectedItems, ...items])]);
  const candidates = wardrobe.filter(item => item.comfort !== 'few-minutes' && canJoin(item));
  return ideas
    .filter(({ from = -Infinity, to = Infinity }) => fahrenheit >= from && fahrenheit <= to)
    .flatMap(({ how, suits, goesWith, piecesNeeded = 1 }) => {
      const pieces = candidates.filter(suits).flatMap(item => {
        if (!goesWith) return [{ item, goesWith: [] }];
        const others = candidates.filter(
          other => other !== item && goesWith(other, item) && canJoin(item, other) && !layersPieceWornAlone([item, other])
        );
        return others.length > 0 ? [{ item, goesWith: pickRandom(others, PIECES_NAMED) }] : [];
      });
      return pieces.length >= piecesNeeded ? [{ how, pieces: pickRandom(pieces, PIECES_NAMED), isCombination }] : [];
    });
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
