export type WardrobeSubCategory =
  | 'Tees'
  | 'Button-Ups'
  | 'Sweaters'
  | 'Tanks & Camis'
  | 'T-Shirts'
  | 'Bodysuits'
  | 'Pants'
  | 'Jeans'
  | 'Skirt'
  | 'Shorts'
  | 'Leggings'
  | 'Joggers'
  | 'Boots'
  | 'Heels'
  | 'Flats'
  | 'Sneakers'
  | 'Sandals'
  | 'Loafers'
  | 'Tote'
  | 'Shoulder'
  | 'Crossbody'
  | 'Clutch'
  | 'Backpack'
  | 'Belt Bag'
  | 'Necklace'
  | 'Bracelet'
  | 'Ring'
  | 'Earrings'
  | 'Belt'
  | 'Beanie'
  | 'Headband'
  | 'Earmuffs'
  | 'Baseball Cap'
  | 'Bucket Hat'
  | 'Sun Hat'
  | 'Beret'
  | 'Flat Cap'
  | 'Hat'
  | 'Scarf'
  | 'Gloves'
  | 'Tights'
  | 'Socks'
  | 'Sunglasses'
  | 'Hair Accessory'
  | 'Tie'
  | 'Watch'
  | 'Cufflinks'
  | 'Dresses'
  | 'Jumpsuits & Rompers'
  | 'Overalls'
  | 'Underwear & Sleepwear'
  | 'Swimwear'
  | 'Blazer'
  | 'Vest'
  | 'Coat'
  | 'Jacket'
  | 'Trench'
  | 'Cape'
  | 'Other';

type SubcategoryDefinition = {
  name: WardrobeSubCategory;
  keywords: string[];
};

const DEFAULT_OTHER: SubcategoryDefinition = { name: 'Other', keywords: [] };

const CATEGORY_SUBCATEGORY_DEFINITIONS: Record<string, SubcategoryDefinition[]> = {
  Tops: [
    { name: 'Button-Ups', keywords: ['button-up', 'button up', 'button-down', 'button down', 'dress shirt', 'oxford', 'collar', 'buttonfront'] },
    { name: 'Sweaters', keywords: ['sweater', 'knit', 'cardigan', 'pullover', 'crewneck', 'turtleneck', 'jumper', 'cashmere', 'sweatshirt'] },
    { name: 'Tanks & Camis', keywords: ['tank', 'camisole', 'cami', 'sleeveless', 'halter'] },
    { name: 'Bodysuits', keywords: ['bodysuit', 'bodice'] },
    { name: 'Tees', keywords: ['tee', 'graphic tee'] },
    { name: 'T-Shirts', keywords: ['t-shirt', 't shirt', 'tshirt'] },
    DEFAULT_OTHER,
  ],
  Bottoms: [
    // Before the jeans, because overalls are often denim
    { name: 'Overalls', keywords: ['overall', 'dungaree'] },
    { name: 'Jeans', keywords: ['jean', 'denim'] },
    { name: 'Pants', keywords: ['pant', 'trouser', 'slack', 'chino'] },
    { name: 'Skirt', keywords: ['skirt', 'skort'] },
    { name: 'Shorts', keywords: ['short', 'shorts'] },
    { name: 'Leggings', keywords: ['legging', 'running tight'] },
    { name: 'Joggers', keywords: ['jogger', 'sweatpant'] },
    DEFAULT_OTHER,
  ],
  Shoes: [
    { name: 'Boots', keywords: ['boot'] },
    { name: 'Heels', keywords: ['heel', 'stiletto', 'pump'] },
    { name: 'Flats', keywords: ['flat', 'ballet'] },
    { name: 'Sneakers', keywords: ['sneaker', 'trainer', 'running shoe', 'tennis shoe', 'jordan'] },
    { name: 'Sandals', keywords: ['sandal', 'slide', 'flip flop', 'flip-flop'] },
    { name: 'Loafers', keywords: ['loafer', 'oxford', 'derby', 'moccasin'] },
    DEFAULT_OTHER,
  ],
  Bags: [
    { name: 'Tote', keywords: ['tote'] },
    { name: 'Shoulder', keywords: ['shoulder bag', 'hobo'] },
    { name: 'Crossbody', keywords: ['crossbody', 'cross-body', 'sling bag'] },
    { name: 'Clutch', keywords: ['clutch', 'wristlet'] },
    { name: 'Backpack', keywords: ['backpack', 'rucksack'] },
    { name: 'Belt Bag', keywords: ['belt bag', 'fanny pack', 'waist bag', 'bum bag'] },
    DEFAULT_OTHER,
  ],
  Jewelry: [
    { name: 'Necklace', keywords: ['necklace', 'pendant', 'choker'] },
    // Before the bracelet, because of its "cuff"
    { name: 'Cufflinks', keywords: ['cufflink', 'cuff link'] },
    { name: 'Watch', keywords: ['watch'] },
    { name: 'Bracelet', keywords: ['bracelet', 'bangle', 'cuff'] },
    // Before the ring, because "earring" has "ring" in it
    { name: 'Earrings', keywords: ['earring', 'earrings', 'stud', 'hoop'] },
    { name: 'Ring', keywords: ['ring'] },
    DEFAULT_OTHER,
  ],
  Accessories: [
    { name: 'Belt', keywords: ['belt'] },
    { name: 'Beanie', keywords: ['beanie', 'toque', 'knit cap', 'skull cap'] },
    { name: 'Headband', keywords: ['headband', 'head band', 'ear warmer'] },
    { name: 'Earmuffs', keywords: ['earmuff', 'ear muff'] },
    { name: 'Bucket Hat', keywords: ['bucket'] },
    { name: 'Sun Hat', keywords: ['sun hat', 'sunhat', 'straw hat', 'floppy hat', 'wide-brim hat', 'wide brim hat'] },
    { name: 'Beret', keywords: ['beret'] },
    // Before the baseball cap, which gets every other cap
    { name: 'Flat Cap', keywords: ['flat cap', 'newsboy', 'baker boy'] },
    { name: 'Baseball Cap', keywords: ['cap', 'baseball hat', 'trucker hat', 'dad hat', 'snapback', 'visor'] },
    { name: 'Hat', keywords: ['hat', 'fedora'] },
    { name: 'Scarf', keywords: ['scarf', 'shawl', 'wrap'] },
    { name: 'Gloves', keywords: ['glove', 'mittens', 'mitten'] },
    { name: 'Tights', keywords: ['tight', 'hosiery'] },
    { name: 'Socks', keywords: ['sock', 'socks'] },
    { name: 'Sunglasses', keywords: ['sunglass', 'sunglasses', 'shades', 'sunnies'] },
    { name: 'Hair Accessory', keywords: ['hair accessory', 'hair clip', 'barrette', 'scrunchie', 'hair tie'] },
    { name: 'Watch', keywords: ['watch'] },
    // Last, because other pieces can be tie-dyed or tie at the waist
    { name: 'Tie', keywords: ['tie', 'necktie', 'bowtie'] },
    DEFAULT_OTHER,
  ],
  Dresses: [
    { name: 'Dresses', keywords: ['dress', 'gown'] },
    { name: 'Jumpsuits & Rompers', keywords: ['jumpsuit', 'romper', 'playsuit', 'catsuit', 'unitard', 'onesie', 'coverall'] },
    DEFAULT_OTHER,
  ],
  'Dresses & One-Pieces': [
    { name: 'Dresses', keywords: ['dress', 'gown'] },
    { name: 'Jumpsuits & Rompers', keywords: ['jumpsuit', 'romper', 'playsuit', 'catsuit', 'unitard', 'onesie', 'coverall'] },
    DEFAULT_OTHER,
  ],
  'Underwear & Sleepwear': [
    { name: 'Underwear & Sleepwear', keywords: ['sleep', 'pajama', 'pyjama', 'nightgown', 'nightdress', 'robe', 'underwear', 'panty', 'panties', 'brief', 'boxer', 'bralette', 'lingerie', 'nightshirt'] },
    DEFAULT_OTHER,
  ],
  Swimwear: [
    { name: 'Swimwear', keywords: ['swim', 'bikini', 'swimsuit', 'one-piece', 'one piece', 'tankini', 'rashguard', 'rash guard', 'boardshort', 'board short', 'trunks'] },
    DEFAULT_OTHER,
  ],
  Outerwear: [
    { name: 'Blazer', keywords: ['blazer', 'sport coat', 'sportcoat', 'suit jacket', 'suit coat'] },
    // Before the coat, because "waistcoat" has "coat" in it
    { name: 'Vest', keywords: ['vest', 'waistcoat', 'gilet'] },
    { name: 'Coat', keywords: ['coat', 'overcoat', 'topcoat', 'peacoat', 'duffle coat', 'puffer', 'puffer coat', 'down coat'] },
    { name: 'Jacket', keywords: ['jacket', 'bomber', 'denim jacket', 'leather jacket', 'windbreaker', 'wind breaker', 'parka', 'anorak', 'field jacket', 'moto jacket'] },
    { name: 'Trench', keywords: ['trench', 'trench coat'] },
    { name: 'Cape', keywords: ['cape', 'poncho', 'capelet'] },
    DEFAULT_OTHER,
  ],
};

function getDefinitions(category: string): SubcategoryDefinition[] {
  return CATEGORY_SUBCATEGORY_DEFINITIONS[category] ?? [DEFAULT_OTHER];
}

/** Short words hide in others, such as "hat" in "that", so they count only on their own. */
const MAX_HIDDEN_WORD_LENGTH = 3;

const names = (text: string, keyword: string): boolean =>
  keyword.length > MAX_HIDDEN_WORD_LENGTH ? text.includes(keyword) : new RegExp(`\\b${keyword}s?\\b`).test(text);

export function listAllSubCategories(): Record<string, WardrobeSubCategory[]> {
  return Object.entries(CATEGORY_SUBCATEGORY_DEFINITIONS).reduce<Record<string, WardrobeSubCategory[]>>(
    (acc, [category, defs]) => {
      acc[category] = defs.map(def => def.name);
      return acc;
    },
    {}
  );
}

export function listSubCategoriesForCategory(category: string): WardrobeSubCategory[] {
  return getDefinitions(category).map(def => def.name);
}

export function normalizeSubCategoryInput(category: string, raw?: string | null): WardrobeSubCategory | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return undefined;
  }
  const match = getDefinitions(category).find(def => def.name.toLowerCase() === trimmed.toLowerCase());
  if (match) {
    return match.name;
  }
  if (trimmed.toLowerCase() === 'other') {
    return 'Other';
  }
  return undefined;
}

export function inferSubCategory(
  category: string,
  title?: string,
  description?: string
): WardrobeSubCategory | undefined {
  const defs = getDefinitions(category);
  const texts = [title, description].flatMap(text => text?.trim().toLowerCase() || []);
  if (texts.length === 0) {
    return undefined;
  }

  // The title first, because a description can name other clothes to wear the item with
  for (const text of texts) {
    const named = defs.find(({ keywords }) => keywords.some(keyword => names(text, keyword)));
    if (named) {
      return named.name;
    }
  }

  return defs.some(def => def.name !== 'Other') ? 'Other' : undefined;
}

export function resolveSubCategory(
  category: string,
  provided?: string | null,
  title?: string,
  description?: string
): WardrobeSubCategory | undefined {
  const normalized = normalizeSubCategoryInput(category, provided);
  if (normalized) {
    return normalized;
  }
  return inferSubCategory(category, title, description);
}

