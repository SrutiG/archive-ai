import type { WardrobeItem } from './wardrobeItem';
import type { WardrobeSubCategory } from '../wardrobeSubcategories';
import { HAT_TYPES } from './hats';

type PieceDetails = Partial<
  Pick<WardrobeItem, 'subCategory' | 'fabrics' | 'warmth' | 'seasons' | 'formalities' | 'silhouettes'>
>;

export interface PieceStyle {
  /**
   * Follows a color: "Black" and "wool scarf". Names a shape or a material too, because "Black sunglasses"
   * says too little to build an outfit with.
   */
  name: string;
  /** What to call it under the heading of its kind, where "wool" is enough. */
  shortName?: string;
  /** Which picture to show. The browser draws these. */
  drawing: string;
  /** 0 is the color that the user's wardrobe has most of, and 1 the next. */
  colorRank?: number;
  details: PieceDetails;
}

/** A kind of piece that most people own, so that a wardrobe without one may have been left incomplete. */
export interface PieceKind {
  id: string;
  name: string;
  /** What the user calls one of them, to complete a description such as "long, with fringe". */
  noun: string;
  category: string;
  /** Any of these counts as owning one. Without them, anything in the category does. */
  subCategories?: WardrobeSubCategory[];
  comesInMetal?: boolean;
  /** An idea of what to type about one that is not listed. */
  example: string;
  styles: PieceStyle[];
}

const COLD_DAYS: PieceDetails = { warmth: 'warm', seasons: ['fall', 'winter'] };
const HOT_DAYS: PieceDetails = { warmth: 'lightweight', seasons: ['spring', 'summer'] };

const TOPS: PieceKind = {
  id: 'tops', name: 'Tops', noun: 'top', category: 'Tops', example: 'Ribbed tank top',
  styles: [
    { name: 'cotton tee', drawing: 'tee', details: { subCategory: 'Tees', fabrics: ['cotton'], formalities: ['casual'] } },
    { name: 'knit sweater', drawing: 'sweater', details: { subCategory: 'Sweaters', fabrics: ['knit'], ...COLD_DAYS } },
    { name: 'button-up shirt', drawing: 'shirt', colorRank: 1, details: { subCategory: 'Button-Ups' } },
  ],
};
const BOTTOMS: PieceKind = {
  id: 'bottoms', name: 'Pants and skirts', noun: 'pants or skirt', category: 'Bottoms', example: 'High-waisted linen pants',
  styles: [
    { name: 'straight-leg jeans', drawing: 'pants', details: { subCategory: 'Jeans', fabrics: ['denim'], formalities: ['casual'], silhouettes: ['straight-leg'] } },
    { name: 'wide-leg trousers', drawing: 'wide-pants', details: { subCategory: 'Pants', silhouettes: ['wide-leg'] } },
    { name: 'midi skirt', drawing: 'skirt', details: { subCategory: 'Skirt', silhouettes: ['midi'] } },
  ],
};
const SHOES: PieceKind = {
  id: 'shoes', name: 'Shoes', noun: 'shoes', category: 'Shoes', example: 'Suede loafers',
  styles: [
    { name: 'sneakers', drawing: 'sneaker', colorRank: 1, details: { subCategory: 'Sneakers', formalities: ['casual'] } },
    { name: 'ankle boots', drawing: 'boot', details: { subCategory: 'Boots', seasons: ['fall', 'winter'] } },
    { name: 'flat sandals', drawing: 'sandal', details: { subCategory: 'Sandals', ...HOT_DAYS } },
  ],
};
const OUTERWEAR: PieceKind = {
  id: 'outerwear', name: 'Jackets and coats', noun: 'jacket or coat', category: 'Outerwear', example: 'Cropped denim jacket',
  styles: [
    { name: 'wool coat', drawing: 'coat', details: { subCategory: 'Coat', fabrics: ['wool'], ...COLD_DAYS } },
    { name: 'leather jacket', drawing: 'jacket', details: { subCategory: 'Jacket', fabrics: ['leather'], formalities: ['casual'] } },
    { name: 'trench coat', drawing: 'coat', colorRank: 1, details: { subCategory: 'Trench', seasons: ['spring', 'fall'] } },
  ],
};
const BAGS: PieceKind = {
  id: 'bags', name: 'Bags', noun: 'bag', category: 'Bags', example: 'Small suede shoulder bag',
  styles: [
    { name: 'tote bag', drawing: 'tote', details: { subCategory: 'Tote' } },
    { name: 'crossbody bag', drawing: 'crossbody', details: { subCategory: 'Crossbody' } },
    { name: 'backpack', drawing: 'backpack', details: { subCategory: 'Backpack', formalities: ['casual'] } },
  ],
};
const JEWELRY: PieceKind = {
  id: 'jewelry', name: 'Jewelry', noun: 'jewelry', category: 'Jewelry', comesInMetal: true, example: 'Pearl choker',
  styles: [
    { name: 'hoop earrings', shortName: 'hoops', drawing: 'hoops', details: { subCategory: 'Earrings' } },
    { name: 'necklace', drawing: 'necklace', details: { subCategory: 'Necklace' } },
    { name: 'ring', drawing: 'ring', details: { subCategory: 'Ring' } },
  ],
};

const BEANIES: PieceKind = {
  id: 'beanies', name: 'Beanies', noun: 'beanie', category: 'Accessories', subCategories: ['Beanie'], example: 'Ribbed, very soft',
  styles: [
    { name: 'wool beanie', shortName: 'wool', drawing: 'beanie', details: { fabrics: ['wool'], ...COLD_DAYS } },
    { name: 'cashmere beanie', shortName: 'cashmere', drawing: 'beanie', details: { fabrics: ['cashmere'], ...COLD_DAYS } },
    { name: 'wool beanie', shortName: 'wool', drawing: 'beanie', colorRank: 1, details: { fabrics: ['wool'], ...COLD_DAYS } },
  ],
};
const SCARVES: PieceKind = {
  id: 'scarves', name: 'Scarves', noun: 'scarf', category: 'Accessories', subCategories: ['Scarf'], example: 'Long, with fringe',
  styles: [
    { name: 'wool scarf', shortName: 'wool', drawing: 'scarf', details: { fabrics: ['wool'], ...COLD_DAYS } },
    { name: 'cashmere scarf', shortName: 'cashmere', drawing: 'scarf', details: { fabrics: ['cashmere'], ...COLD_DAYS } },
    { name: 'wool scarf', shortName: 'wool', drawing: 'scarf', colorRank: 1, details: { fabrics: ['wool'], ...COLD_DAYS } },
  ],
};
const GLOVES: PieceKind = {
  id: 'gloves', name: 'Gloves', noun: 'gloves', category: 'Accessories', subCategories: ['Gloves'], example: 'Knit, for touchscreens',
  styles: [
    { name: 'leather gloves', shortName: 'leather', drawing: 'gloves', details: { fabrics: ['leather'], ...COLD_DAYS } },
    { name: 'wool gloves', shortName: 'wool', drawing: 'gloves', details: { fabrics: ['wool'], ...COLD_DAYS } },
    { name: 'wool gloves', shortName: 'wool', drawing: 'gloves', colorRank: 1, details: { fabrics: ['wool'], ...COLD_DAYS } },
  ],
};
const EAR_WARMERS: PieceKind = {
  id: 'ear-warmers', name: 'Earmuffs or headband', noun: 'ear warmer', category: 'Accessories',
  subCategories: ['Earmuffs', 'Headband'], example: 'Fleece headband',
  styles: [
    { name: 'earmuffs', drawing: 'earmuffs', details: { subCategory: 'Earmuffs', ...COLD_DAYS } },
    { name: 'earmuffs', drawing: 'earmuffs', colorRank: 1, details: { subCategory: 'Earmuffs', ...COLD_DAYS } },
    { name: 'knit headband', shortName: 'headband', drawing: 'headband', details: { subCategory: 'Headband', fabrics: ['knit'], ...COLD_DAYS } },
  ],
};

const SANDALS: PieceKind = {
  id: 'sandals', name: 'Sandals', noun: 'sandals', category: 'Shoes', subCategories: ['Sandals'], example: 'Strappy, flat',
  styles: [
    { name: 'flat sandals', shortName: 'flat', drawing: 'sandal', details: { ...HOT_DAYS, formalities: ['casual'] } },
    { name: 'heeled sandals', shortName: 'heeled', drawing: 'heeled-sandal', details: HOT_DAYS },
    { name: 'slides', drawing: 'slide', details: { ...HOT_DAYS, formalities: ['casual'] } },
  ],
};
const SHORTS: PieceKind = {
  id: 'shorts', name: 'Shorts', noun: 'shorts', category: 'Bottoms', subCategories: ['Shorts'], example: 'Linen, high-waisted',
  styles: [
    { name: 'denim shorts', shortName: 'denim', drawing: 'shorts', details: { ...HOT_DAYS, fabrics: ['denim'], formalities: ['casual'] } },
    { name: 'linen shorts', shortName: 'linen', drawing: 'shorts', details: { ...HOT_DAYS, fabrics: ['linen'] } },
    { name: 'tailored shorts', shortName: 'tailored', drawing: 'tailored-shorts', details: HOT_DAYS },
  ],
};
const HATS: PieceKind = {
  id: 'hats', name: 'Hats', noun: 'hat', category: 'Accessories', subCategories: HAT_TYPES, example: 'Straw, wide brim',
  styles: [
    { name: 'wide-brim hat', shortName: 'wide-brim', drawing: 'wide-brim-hat', details: { subCategory: 'Sun Hat', ...HOT_DAYS } },
    { name: 'baseball cap', drawing: 'cap', details: { subCategory: 'Baseball Cap', formalities: ['casual'] } },
    { name: 'bucket hat', shortName: 'bucket', drawing: 'bucket-hat', details: { subCategory: 'Bucket Hat', formalities: ['casual'] } },
  ],
};

const EARRINGS: PieceKind = {
  id: 'earrings', name: 'Earrings', noun: 'earrings', category: 'Jewelry', subCategories: ['Earrings'],
  comesInMetal: true, example: 'Small huggies',
  styles: [
    { name: 'hoop earrings', shortName: 'hoops', drawing: 'hoops', details: {} },
    { name: 'stud earrings', shortName: 'studs', drawing: 'studs', details: {} },
    { name: 'hoop earrings', shortName: 'hoops', drawing: 'hoops', colorRank: 1, details: {} },
  ],
};
const SUNGLASSES: PieceKind = {
  id: 'sunglasses', name: 'Sunglasses', noun: 'sunglasses', category: 'Accessories', subCategories: ['Sunglasses'],
  example: 'Hexagonal, silver frame',
  styles: [
    { name: 'cat-eye sunglasses', shortName: 'cat-eye', drawing: 'cat-eye-sunglasses', details: {} },
    { name: 'round sunglasses', shortName: 'round', drawing: 'round-sunglasses', details: {} },
    { name: 'aviator sunglasses', shortName: 'aviators', drawing: 'aviator-sunglasses', details: {} },
    { name: 'rectangular sunglasses', shortName: 'rectangular', drawing: 'rectangular-sunglasses', details: {} },
    { name: 'square sunglasses', shortName: 'square', drawing: 'square-sunglasses', details: {} },
    { name: 'oversized sunglasses', shortName: 'oversized', drawing: 'oversized-sunglasses', details: {} },
    { name: 'wraparound sunglasses', shortName: 'wrap', drawing: 'wraparound-sunglasses', details: {} },
  ],
};
const BELTS: PieceKind = {
  id: 'belts', name: 'Belts', noun: 'belt', category: 'Accessories', subCategories: ['Belt'], example: 'Thin, gold buckle',
  styles: [
    { name: 'leather belt', shortName: 'leather', drawing: 'belt', details: { fabrics: ['leather'] } },
    { name: 'wide leather belt', shortName: 'wide leather', drawing: 'wide-belt', details: { fabrics: ['leather'] } },
    { name: 'braided belt', shortName: 'braided', drawing: 'braided-belt', details: {} },
  ],
};
const DRESSES: PieceKind = {
  id: 'dresses', name: 'Dresses', noun: 'dress', category: 'Dresses', example: 'Wrap dress, midi',
  styles: [
    { name: 'slip dress', drawing: 'slip-dress', details: { subCategory: 'Dresses' } },
    { name: 'shirt dress', drawing: 'shirt-dress', details: { subCategory: 'Dresses' } },
    { name: 'knit dress', drawing: 'knit-dress', details: { subCategory: 'Dresses', fabrics: ['knit'] } },
  ],
};

/** Why pieces are suggested. Each reason has the kinds to look for, most useful first. */
export const KINDS_BY_REASON = {
  basics: [TOPS, BOTTOMS, SHOES, OUTERWEAR, BAGS, JEWELRY],
  cold: [BEANIES, SCARVES, GLOVES, EAR_WARMERS],
  hot: [SUNGLASSES, SANDALS, SHORTS, HATS],
  extras: [EARRINGS, SUNGLASSES, BELTS, DRESSES],
};

export type SuggestionReason = keyof typeof KINDS_BY_REASON;

export const isPieceKind = (id: string): boolean =>
  Object.values(KINDS_BY_REASON).flat().some(kind => kind.id === id);
