import type { WardrobeSubCategory } from '../wardrobeSubcategories';

export type WardrobeColorOption =
  | 'black'
  | 'white'
  | 'gray'
  | 'charcoal'
  | 'slate'
  | 'silver'
  | 'navy'
  | 'blue'
  | 'teal'
  | 'turquoise'
  | 'cyan'
  | 'sky-blue'
  | 'indigo'
  | 'green'
  | 'emerald'
  | 'mint'
  | 'sage'
  | 'forest'
  | 'lime'
  | 'olive'
  | 'red'
  | 'crimson'
  | 'maroon'
  | 'rust'
  | 'terracotta'
  | 'burgundy'
  | 'pink'
  | 'magenta'
  | 'fuchsia'
  | 'rose'
  | 'coral'
  | 'salmon'
  | 'purple'
  | 'violet'
  | 'eggplant'
  | 'lilac'
  | 'lavender'
  | 'plum'
  | 'yellow'
  | 'gold'
  | 'mustard'
  | 'amber'
  | 'orange'
  | 'peach'
  | 'apricot'
  | 'brown'
  | 'chocolate'
  | 'caramel'
  | 'coffee'
  | 'taupe'
  | 'tan'
  | 'beige'
  | 'cream'
  | 'ivory'
  | 'ecru'
  | 'camel'
  | 'khaki'
  | 'metallic'
  | 'multicolor'
  | 'other';

export type WardrobeFabricOption =
  | 'cotton'
  | 'linen'
  | 'silk'
  | 'wool'
  | 'cashmere'
  | 'denim'
  | 'leather'
  | 'suede'
  | 'knit'
  | 'synthetic'
  | 'chiffon'
  | 'satin'
  | 'velvet'
  | 'lace'
  | 'modal'
  | 'rayon'
  | 'tencel'
  | 'nylon'
  | 'polyester'
  | 'cupro'
  | 'acetate'
  | 'acrylic'
  | 'other';

export type WardrobePatternOption =
  | 'solid'
  | 'striped'
  | 'plaid'
  | 'check'
  | 'floral'
  | 'animal'
  | 'polka-dot'
  | 'geometric'
  | 'graphic'
  | 'abstract'
  | 'textured'
  | 'other';

export type WardrobeSilhouetteOption =
  | 'a-line'
  | 'column'
  | 'fit-and-flare'
  | 'cocoon'
  | 'trapeze'
  | 'bodycon'
  | 'wide-leg'
  | 'straight-leg'
  | 'high-rise'
  | 'mid-rise'
  | 'low-rise'
  | 'cropped'
  | 'hip-length'
  | 'mid-thigh'
  | 'waist-length'
  | 'knee-length'
  | 'long'
  | 'ankle-length'
  | 'full-length'
  | 'capri'
  | '7/8-length'
  | '3/4-length'
  | 'mini'
  | 'midi'
  | 'maxi'
  | 'tea-length'
  | 'floor-length'
  | 'long-sleeve'
  | 'short-sleeve'
  | 'sleeveless'
  | 'peplum'
  | 'asymmetrical-hem'
  | 'v-neck'
  | 'boat-neck'
  | 'mock-neck'
  | 'turtleneck'
  | 'crew-neck'
  | 'scoop-neck'
  | 'scoop'
  | 'square-neck'
  | 'sweetheart'
  | 'off-the-shoulder'
  | 'halter-neck'
  | 'cowl-neck'
  | 'hooded'
  | 'collared'
  | 'collarless'
  | 'other';

export type WardrobeFitOption =
  | 'second-skin'
  | 'slim'
  | 'regular'
  | 'relaxed'
  | 'oversized'
  | 'tailored'
  | 'other';

export type WardrobeFormalityOption =
  | 'casual'
  | 'smart-casual'
  | 'business-casual'
  | 'business-formal'
  | 'evening'
  | 'formal'
  | 'athleisure'
  | 'other';

export type WardrobeStyleTagOption =
  | 'minimalist'
  | 'classic'
  | 'modern'
  | 'trendy'
  | 'edgy'
  | 'boho'
  | 'preppy'
  | 'athleisure'
  | 'streetwear'
  | 'romantic'
  | 'feminine'
  | 'androgynous'
  | 'workwear'
  | 'vintage'
  | 'sporty'
  | 'heritage'
  | 'other';

export type WardrobeSeasonOption = 'spring' | 'summer' | 'fall' | 'winter' | 'all-season';

export type WardrobeOccasionOption =
  | 'work'
  | 'weekend'
  | 'date'
  | 'family'
  | 'travel'
  | 'party'
  | 'formal-event'
  | 'outdoor'
  | 'athletic'
  | 'lounging'
  | 'wedding'
  | 'other';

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
  category: string;
  subCategory?: WardrobeSubCategory;
  description?: string; // Extended description for outfit generation
  silhouettes?: WardrobeSilhouetteOption[];
  colors?: WardrobeColorOption[];
  fabrics?: WardrobeFabricOption[];
  pattern?: WardrobePatternOption;
  silhouette?: WardrobeSilhouetteOption; // legacy single value
  fit?: WardrobeFitOption;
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
