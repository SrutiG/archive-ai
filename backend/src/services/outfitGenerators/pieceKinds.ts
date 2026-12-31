import type { HowToGuide, WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from '../../domain';
import { isSkort } from '../../domain/outfitChecks';

/** The boldness that someone can ask for and that an idea can meet. A safe outfit has none. */
export type IdeaBoldness = 'balanced' | 'bold' | 'surprise';

/** From the words that the outfit form writes. */
export function readBoldness(prompt = ''): IdeaBoldness | undefined {
  const [, asked] = /\bBoldness: (Balanced|Bold|Surprise)\b/i.exec(prompt) ?? [];
  return asked?.toLowerCase() as IdeaBoldness | undefined;
}

export interface Idea {
  /** Ideas that look alike have the same one, and count as one idea when someone has seen them. */
  name: string;
  how: string;
  /** How to do it, step by step, for the person. The AI does not see it, and it is shown exactly as written here. */
  steps?: string;
  /**
   * From how bold a person rated a picture of it, from 1 to 10: balanced up to 4, bold for 5 and 6, and a surprise from 7.
   */
  boldness: IdeaBoldness;
  /** The temperatures that it suits, in °F. */
  from?: number;
  to?: number;
  /** Left out for a person who only likes to wear black. */
  isColorful?: boolean;
  /** Set when it only suits some plans. Looked for in the request. */
  onlyFor?: RegExp;
  suits: (item: WardrobeItem) => boolean;
  /** One, unless the idea needs more pieces of the same kind. */
  piecesNeeded?: number;
  /** Set when it only looks right with some pieces. */
  goesWith?: (other: WardrobeItem, item: WardrobeItem) => boolean;
}

export interface OtherWay extends Idea {
  /** Finds it in what the person was told about earlier outfits, where the AI has put it in its own words. */
  seenAs: RegExp;
  guide?: HowToGuide;
}

export const DELICATE: WardrobeFabricOption[] = ['silk', 'satin', 'chiffon', 'lace', 'acetate', 'leather', 'suede'];
export const SHINY: WardrobeFabricOption[] = ['silk', 'satin', 'acetate', 'leather', 'faux-leather', 'patent-leather'];
export const FUZZY: WardrobeFabricOption[] = ['velvet', 'fleece', 'shearling', 'faux-fur'];
export const BELOW_THE_KNEE: WardrobeSilhouetteOption[] = ['midi', 'tea-length', '7/8-length', 'ankle-length', 'maxi', 'floor-length', 'full-length'];
export const TO_THE_HIP_OR_LONGER: WardrobeSilhouetteOption[] = ['hip-length', 'mid-thigh', 'long'];
export const TO_THE_WAIST: WardrobeSilhouetteOption[] = ['cropped', 'waist-length'];
export const TO_THE_HIP_OR_SHORTER: WardrobeSilhouetteOption[] = [...TO_THE_WAIST, 'hip-length'];
export const LONG_COAT: WardrobeSilhouetteOption[] = ['knee-length', 'long', ...BELOW_THE_KNEE];

export const hasShape = ({ silhouettes }: WardrobeItem, ...shapes: WardrobeSilhouetteOption[]): boolean =>
  shapes.some(shape => silhouettes?.includes(shape));
export const hasFabric = ({ fabrics }: WardrobeItem, choices: WardrobeFabricOption[]): boolean => choices.some(fabric => fabrics?.includes(fabric));
export const isDelicate = (item: WardrobeItem): boolean => hasFabric(item, DELICATE);
/** Wool can be fuzzy or smooth, so its words decide. */
export const isFuzzy = (item: WardrobeItem): boolean =>
  hasFabric(item, FUZZY) || /mohair|angora|fuzzy|fluffy|brushed/i.test(`${item.title} ${item.description ?? ''}`);
export const isSheer = ({ sheerness }: WardrobeItem): boolean => sheerness === 'sheer' || sheerness === 'semi-sheer';
export const isRoomy = ({ fit }: WardrobeItem): boolean => fit === 'relaxed' || fit === 'oversized';
export const isBlack = ({ colors }: WardrobeItem): boolean => colors?.[0] === 'black';
/** Black over black hides where one piece ends and the other starts. */
export const standsOutFrom = ({ colors }: WardrobeItem, other: WardrobeItem): boolean => colors?.[0] !== other.colors?.[0];

export const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';
// "alone" pieces are left out of the ideas that need another top
export const isShirt = (item: WardrobeItem): boolean =>
  isTop(item) && item.layering !== 'alone' && (item.subCategory === 'Button-Ups' || hasShape(item, 'collared'));
/** A polo or a collared sweater does not open all the way down. */
export const isButtonShirt = (item: WardrobeItem): boolean =>
  isShirt(item) && !['Sweaters', 'Tees'].includes(item.subCategory ?? '') && !/\b(polo|popover|half[- ]button|sweater|sweatshirt)/i.test(item.title);
export const isFittedTop = (item: WardrobeItem): boolean =>
  isTop(item) && item.layering !== 'alone' && item.layering !== 'under' && /\b(corset|bustier|cami(sole)?|tank)\b/i.test(item.title);
export const isTee = (item: WardrobeItem): boolean =>
  isTop(item) && item.subCategory === 'Tees' && item.layering !== 'alone' && item.layering !== 'under' && !hasShape(item, 'long-sleeve');
export const isKnit = (item: WardrobeItem): boolean => item.subCategory === 'Sweaters' && item.layering !== 'alone';
export const isCardigan = (item: WardrobeItem): boolean => isKnit(item) && /cardigan/i.test(item.title);
export const isSlimTop = (item: WardrobeItem): boolean => isTop(item) && ['second-skin', 'slim', 'tailored'].includes(item.fit ?? '');
/** Warm enough to be the only coat. A thick hoodie is outerwear too, but looks like a layer. */
export const isWarmCoat = ({ category, warmth, title }: WardrobeItem): boolean =>
  category === 'Outerwear' && warmth === 'warm' && !/hoodie|sweatshirt/i.test(title);
/** It closes with buttons all the way, so it can be turned around or tied. */
export const isButtonCardigan = (item: WardrobeItem): boolean =>
  isCardigan(item) && !/\bzip|open.front/i.test(`${item.title} ${item.description ?? ''}`);
export const isPuffer = ({ title }: WardrobeItem): boolean => /puffer|\bdown\b|parka/i.test(title);
export const isBlazer = ({ subCategory }: WardrobeItem): boolean => subCategory === 'Blazer';
/** Joggers and leggings are often someone's only narrow pants. Under a skirt or a blazer they look like a stand-in for them. */
export const isSportswear = ({ subCategory, formalities }: WardrobeItem): boolean =>
  subCategory === 'Joggers' || subCategory === 'Leggings' || Boolean(formalities?.includes('athleisure'));
export const isNarrowPants = (item: WardrobeItem): boolean =>
  item.category === 'Bottoms' &&
  !isSportswear(item) &&
  hasShape(item, 'straight-leg', 'tapered-leg', 'skinny-leg') &&
  !hasShape(item, 'wide-leg', 'mini');
export const isDressyShorts = (item: WardrobeItem): boolean => item.subCategory === 'Shorts' && !isSportswear(item);
export const isScarf = ({ subCategory, title }: WardrobeItem): boolean => subCategory === 'Scarf' && !/infinity|snood/i.test(title);

/** Whether a scarf is long enough from corner to corner. True when its description does not give a size. */
export function reaches({ description = '' }: WardrobeItem, centimeters: number): boolean {
  const [, width, length] = /(\d+)\s*(?:cm)?\s*[x×]\s*(\d+)\s*cm/i.exec(description) ?? [];
  return !width || Math.hypot(Number(width), Number(length)) >= centimeters;
}

export const isSilkScarf = (item: WardrobeItem): boolean => isScarf(item) && Boolean(item.fabrics?.includes('silk'));
export const isLongSkirt = (item: WardrobeItem): boolean => item.subCategory === 'Skirt' && hasShape(item, ...BELOW_THE_KNEE);
export const isLongSheerSkirt = (item: WardrobeItem): boolean => isLongSkirt(item) && isSheer(item);
export const isTurtleneck = (item: WardrobeItem): boolean => isKnit(item) && hasShape(item, 'turtleneck');
/** What the person is told to do has to be possible, so a piece without a fit counts as neither loose nor roomy. */
export const isLoose = (item: WardrobeItem): boolean => isRoomy(item) || item.fit === 'regular';
const saysAny = ({ title, description }: WardrobeItem, words: RegExp): boolean => words.test(`${title} ${description ?? ''}`);
/** So that a waistband made for the waist goes around something wider. */
export const hasStretchyWaist = (item: WardrobeItem): boolean => saysAny(item, /elastic|stretch|smocked|jersey|knit/i);
export const hasBeltLoops = (item: WardrobeItem): boolean =>
  !isSportswear(item) &&
  item.subCategory !== 'Overalls' &&
  !saysAny(item, /elastic|drawstring|pull[- ]on/i) &&
  (hasFabric(item, ['denim', 'canvas']) || saysAny(item, /\b(belted|belt loops?|trousers|jeans|chinos?|cargos?)\b/i));
/** Enough fabric to fall in folds, so that it can be knotted, tucked or pinned up. A straight skirt with a slit has none to spare. */
export const isFullSkirt = (item: WardrobeItem): boolean =>
  isLongSkirt(item) && !isSheer(item) && !isDelicate(item) && item.fit !== 'slim' && !saysAny(item, /\bslits?\b/i) && (isRoomy(item) || hasShape(item, 'a-line', 'fit-and-flare'));
export const isShortSkirt = (item: WardrobeItem): boolean => item.subCategory === 'Skirt' && hasShape(item, 'mini', 'mid-thigh') && !isSkort(item);
/** Long enough to button or tie around the body. */
export const isLongShirt = (item: WardrobeItem): boolean => isButtonShirt(item) && hasShape(item, 'long-sleeve') && hasShape(item, ...TO_THE_HIP_OR_LONGER);
export const isSkinnyBelt = ({ subCategory, title }: WardrobeItem): boolean => subCategory === 'Belt' && /skinny|thin|narrow/i.test(title);
