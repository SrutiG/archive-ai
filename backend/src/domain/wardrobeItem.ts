import type {
  COLORS,
  COMFORTS,
  FABRICS,
  FITS,
  FORMALITIES,
  LAYERINGS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SHEERNESSES,
  SILHOUETTES,
  STYLE_TAGS,
  WARMTHS,
  WEARABLE_WHENS,
} from './attributeOptions';
import type { WardrobeSubCategory } from '../wardrobeSubcategories';

export type WardrobeColorOption = (typeof COLORS)[number];
export type WardrobeFabricOption = (typeof FABRICS)[number];
export type WardrobePatternOption = (typeof PATTERNS)[number];
export type WardrobeSilhouetteOption = (typeof SILHOUETTES)[number];
export type WardrobeFitOption = (typeof FITS)[number];
export type WardrobeWarmthOption = (typeof WARMTHS)[number];
export type WardrobeSheernessOption = (typeof SHEERNESSES)[number];
export type WardrobeLayeringOption = (typeof LAYERINGS)[number];
export type WardrobeComfortOption = (typeof COMFORTS)[number];
export type WardrobeWearableWhenOption = (typeof WEARABLE_WHENS)[number];
export type WardrobeFormalityOption = (typeof FORMALITIES)[number];
export type WardrobeStyleTagOption = (typeof STYLE_TAGS)[number];
export type WardrobeSeasonOption = (typeof SEASONS)[number];
export type WardrobeOccasionOption = (typeof OCCASIONS)[number];

export type WardrobeBrandOption =
  | 'Rick Owens'
  | 'Maison Margiela'
  | 'Ann Demeulemeester'
  | 'Yohji Yamamoto'
  | 'Comme des Garçons'
  | 'Issey Miyake'
  | 'Junya Watanabe'
  | 'Acne Studios'
  | 'Helmut Lang'
  | 'Raf Simons'
  | 'Dries Van Noten'
  | 'Balenciaga'
  | 'Vetements'
  | 'Dion Lee'
  | 'Peter Do'
  | 'The Row'
  | 'Celine'
  | 'Loewe'
  | 'Bottega Veneta'
  | 'Prada'
  | 'Miu Miu'
  | 'Saint Laurent'
  | 'Gucci'
  | 'Dior'
  | 'Chanel'
  | 'Versace'
  | 'Fendi'
  | 'Givenchy'
  | 'Jil Sander'
  | 'Marni'
  | 'Stella McCartney'
  | 'Vivienne Westwood'
  | 'Alexander McQueen'
  | 'Banana Republic'
  | 'Camper'
  | 'Professor E'
  | 'Zara'
  | 'H&M'
  | 'COS'
  | 'Arket'
  | 'Everlane'
  | 'Cuyana'
  | 'Reformation'
  | 'Aritzia'
  | 'Ganni'
  | 'Staud'
  | 'Nanushka'
  | 'Totême'
  | 'Vintage'
  | 'Thrift'
  | 'Jean Paul Gaultier'
  | 'Deadwood'
  | 'Stussy'
  | 'Moschino'
  | 'Other';

export interface WardrobeItem {
  id: string;
  title: string;
  imageUrl?: string; // Optional - can use placeholder images if not provided
  /** The shop's page for this item. */
  productUrl?: string;
  category: string;
  subCategory?: WardrobeSubCategory;
  description?: string; // Extended description for outfit generation
  silhouettes?: WardrobeSilhouetteOption[];
  colors?: WardrobeColorOption[];
  fabrics?: WardrobeFabricOption[];
  /** A guess that waits for the user's yes. Empty when there is nothing to ask, or they are not sure. */
  likelyFabrics?: WardrobeFabricOption[];
  pattern?: WardrobePatternOption;
  silhouette?: WardrobeSilhouetteOption; // legacy single value
  fit?: WardrobeFitOption;
  warmth?: WardrobeWarmthOption;
  sheerness?: WardrobeSheernessOption;
  layering?: WardrobeLayeringOption;
  comfort?: WardrobeComfortOption;
  /** What bothers the person about wearing it. Can end with something they typed. */
  discomforts?: string[];
  wearableWhen?: WardrobeWearableWhenOption;
  formalities?: WardrobeFormalityOption[];
  styleTags?: WardrobeStyleTagOption[];
  seasons?: WardrobeSeasonOption[];
  occasions?: WardrobeOccasionOption[];
  careNotes?: string;
  brand?: WardrobeBrandOption;
  measurements?: {
    // Category-specific measurements
    size?: string; // Generic size (S, M, L, XL, etc.)
    waist?: number; // Inches or cm
    inseam?: number; // Inches or cm
    chest?: number; // Inches or cm
    length?: number; // Inches or cm
    shoeSize?: string; // US, EU, UK sizes
    [key: string]: string | number | undefined; // Allow flexible measurements
  };
  createdAt: string;
}
