import { slugify } from './slugs';
import type { WardrobeColorOption } from './wardrobeItem';

/** What to photograph for each type of clothing. Types with the same words share a picture. */
const TYPES: Record<string, { usual: string } & Record<string, string>> = {
  Tops: {
    usual: 'plain long-sleeve top',
    Tees: 'plain crew-neck T-shirt',
    'T-Shirts': 'plain crew-neck T-shirt',
    'Button-Ups': 'button-up shirt',
    Sweaters: 'fine-knit crew-neck sweater',
    'Tanks & Camis': 'fitted tank top',
    Bodysuits: 'fitted long-sleeve bodysuit',
  },
  Bottoms: {
    usual: 'straight-leg trousers',
    Pants: 'straight-leg trousers',
    Jeans: 'straight-leg denim jeans',
    Skirt: 'midi skirt',
    Shorts: 'tailored shorts',
    Leggings: 'leggings',
    Joggers: 'cuffed jogger pants',
    Overalls: 'bib overalls',
  },
  Dresses: {
    usual: 'midi dress',
    Dresses: 'midi dress',
    'Jumpsuits & Rompers': 'wide-leg jumpsuit',
  },
  Outerwear: {
    usual: 'zip-up jacket',
    Blazer: 'single-breasted blazer',
    Vest: 'button-front waistcoat',
    Coat: 'long wool coat',
    Jacket: 'zip-up jacket',
    Trench: 'belted trench coat',
    Cape: 'wool cape',
  },
  Shoes: {
    usual: 'pair of low-top shoes',
    Boots: 'pair of leather ankle boots',
    Heels: 'pair of pointed high-heel pumps',
    Flats: 'pair of ballet flats',
    Sneakers: 'pair of low-top sneakers',
    Sandals: 'pair of strappy flat sandals',
    Loafers: 'pair of leather loafers',
  },
  Bags: {
    usual: 'leather handbag',
    Tote: 'leather tote bag',
    Shoulder: 'leather shoulder bag',
    Crossbody: 'small leather crossbody bag',
    Clutch: 'leather clutch bag',
    Backpack: 'minimal backpack',
    'Belt Bag': 'belt bag',
  },
  Jewelry: {
    usual: 'pendant necklace',
    Necklace: 'pendant necklace',
    Bracelet: 'cuff bracelet',
    Cufflinks: 'pair of cufflinks',
    Watch: 'classic wristwatch',
    Ring: 'plain band ring',
    Earrings: 'pair of hoop earrings',
  },
  Accessories: {
    usual: 'leather belt',
    Belt: 'leather belt',
    Beanie: 'ribbed knit beanie',
    Headband: 'wide knit headband',
    Earmuffs: 'pair of fluffy earmuffs',
    Hat: 'felt hat',
    Scarf: 'folded wool scarf',
    Gloves: 'pair of leather gloves',
    Tights: 'folded pair of tights',
    Socks: 'pair of crew socks',
    Sunglasses: 'pair of sunglasses',
    'Hair Accessory': 'hair claw clip',
    Watch: 'classic wristwatch',
    Tie: 'rolled necktie',
  },
  Activewear: {
    usual: 'plain athletic T-shirt',
    Leggings: 'leggings',
    Joggers: 'cuffed jogger pants',
    Shorts: 'athletic shorts',
    Skirt: 'pleated tennis skirt',
    Pants: 'straight-leg track pants',
  },
  'Underwear & Sleepwear': { usual: 'folded cotton pajama set' },
  Swimwear: { usual: 'one-piece swimsuit laid flat' },
};

/** Our color names in words that a picture can be made from. */
const COLOR_WORDS: Record<WardrobeColorOption, string> = {
  black: 'black', white: 'white', gray: 'mid gray', charcoal: 'charcoal gray', slate: 'slate gray', silver: 'silver',
  navy: 'navy blue', blue: 'blue', teal: 'teal', turquoise: 'turquoise', cyan: 'cyan', 'sky-blue': 'sky blue',
  indigo: 'indigo', green: 'green', emerald: 'emerald green', mint: 'mint green', sage: 'sage green',
  forest: 'forest green', lime: 'lime green', olive: 'olive green', red: 'red', crimson: 'crimson red',
  maroon: 'maroon', rust: 'rust orange', terracotta: 'terracotta', burgundy: 'burgundy', pink: 'pink',
  magenta: 'magenta', fuchsia: 'fuchsia', rose: 'dusty rose', coral: 'coral', salmon: 'salmon pink', purple: 'purple',
  violet: 'violet', eggplant: 'eggplant purple', lilac: 'lilac', lavender: 'lavender', plum: 'plum purple',
  yellow: 'yellow', gold: 'gold', mustard: 'mustard yellow', amber: 'amber', orange: 'orange', peach: 'peach',
  apricot: 'apricot', brown: 'brown', chocolate: 'chocolate brown', caramel: 'caramel brown', coffee: 'coffee brown',
  taupe: 'taupe', tan: 'tan', beige: 'beige', cream: 'cream', ivory: 'ivory', ecru: 'ecru', camel: 'camel',
  khaki: 'khaki', metallic: 'metallic silver', multicolor: 'multicolored', other: 'black',
};

/** Requests can hold any text, including names that every object has, such as "constructor". */
const isKeyOf = <T extends object>(table: T, key: string | undefined): key is string & keyof T =>
  key !== undefined && Object.keys(table).includes(key);

export interface ExamplePhoto {
  /** Where the picture is stored. */
  path: string;
  prompt: string;
}

/** The picture that stands for a type and color, or undefined for a category we do not know. */
export function describeExamplePhoto(
  category: string,
  subcategory?: string,
  color?: string
): ExamplePhoto | undefined {
  if (!isKeyOf(TYPES, category)) {
    return undefined;
  }
  const types = TYPES[category];
  const type = isKeyOf(types, subcategory) ? types[subcategory] : types.usual;
  const colorWords = COLOR_WORDS[isKeyOf(COLOR_WORDS, color) ? color : 'black'];

  return {
    path: `examples/${slugify(type)}/${slugify(colorWords)}.webp`,
    prompt:
      `Online shop product photo of one ${colorWords} ${type}. Modern, well made and simply designed. ` +
      'The whole item is visible, seen from the front and centered, with space around it. ' +
      'Plain light warm gray background, soft even daylight, a faint natural shadow, realistic material texture, ' +
      `and a true ${colorWords} color. No person, body, mannequin, hanger, text, logo or other objects.`,
  };
}
