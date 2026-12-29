import type { WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from '../../domain';

/** The boldness that someone can ask for and that an idea can meet. A safe outfit has none. */
export type IdeaBoldness = 'balanced' | 'bold' | 'surprise';

export interface Idea {
  /** Ideas that look alike have the same one, and count as one idea when someone has seen them. */
  name: string;
  how: string;
  /**
   * How it looks from across a room, by itself and with plain pieces around it. A styling trick is balanced, a layer or
   * piece in an unexpected place is bold, and only one that turns a piece into something else is a surprise.
   */
  boldness: IdeaBoldness;
  /** The temperatures that it suits, in °F. */
  from?: number;
  to?: number;
  /** Left out for a person who only likes to wear black. */
  isColorful?: boolean;
  suits: (item: WardrobeItem) => boolean;
  /** One, unless the idea needs more pieces of the same kind. */
  piecesNeeded?: number;
  /** Set when it only looks right with some pieces. */
  goesWith?: (other: WardrobeItem, item: WardrobeItem) => boolean;
}

export interface OtherWay extends Idea {
  /** Finds it in what the person was told about earlier outfits, where the AI has put it in its own words. */
  seenAs: RegExp;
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
