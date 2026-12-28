/**
 * Every value that an item's details can have. The types, the AI answers and the keyword search all
 * use these lists. `frontend/src/constants/wardrobeAttributes.ts` offers the same values in the forms.
 */
export const COLORS = [
  'black', 'white', 'gray', 'charcoal', 'slate', 'silver', 'navy', 'blue', 'teal', 'turquoise',
  'cyan', 'sky-blue', 'indigo', 'green', 'emerald', 'mint', 'sage', 'forest', 'lime', 'olive',
  'red', 'crimson', 'maroon', 'rust', 'terracotta', 'burgundy', 'pink', 'magenta', 'fuchsia',
  'rose', 'coral', 'salmon', 'purple', 'violet', 'eggplant', 'lilac', 'lavender', 'plum', 'yellow',
  'gold', 'mustard', 'amber', 'orange', 'peach', 'apricot', 'brown', 'chocolate', 'caramel',
  'coffee', 'taupe', 'tan', 'beige', 'cream', 'ivory', 'ecru', 'camel', 'khaki', 'metallic',
  'multicolor', 'other',
] as const;

/** What is sewn or knitted into clothes, shoes and bags. These words mean the same in any sentence. */
export const CLOTHS = [
  'cotton', 'canvas', 'linen', 'silk', 'wool', 'cashmere', 'denim', 'leather', 'suede', 'knit', 'synthetic',
  'chiffon', 'satin', 'velvet', 'lace', 'modal', 'rayon', 'tencel', 'nylon', 'polyester', 'cupro',
  'acetate', 'acrylic', 'faux-leather', 'patent-leather', 'shearling', 'fleece', 'faux-fur', 'other',
] as const;

/**
 * What jewelry and hard accessories are made of. In a description they often mean something else, such as
 * a silver color, pearl buttons or a rubber sole, so the keyword search leaves them out.
 */
export const HARD_MATERIALS = [
  'metal', 'silver', 'gold', 'silver-plated', 'gold-plated', 'platinum', 'titanium', 'stainless-steel', 'brass',
  'cord', 'string', 'beads', 'stone', 'gemstone', 'diamond', 'crystal', 'pearl', 'shell',
  'enamel', 'glass', 'resin', 'wood', 'ceramic', 'plastic', 'rubber', 'straw',
] as const;

export const FABRICS = [...CLOTHS, ...HARD_MATERIALS] as const;

/** The ones that say what an item is made of. "Is it made of knit?" helps nobody. */
export const GUESSABLE_FABRICS = FABRICS.filter(fabric => fabric !== 'knit' && fabric !== 'other');

export const PATTERNS = [
  'solid', 'striped', 'plaid', 'check', 'floral', 'animal', 'polka-dot', 'geometric', 'graphic',
  'abstract', 'textured', 'other',
] as const;

export const SILHOUETTES = [
  'a-line', 'column', 'fit-and-flare', 'cocoon', 'trapeze', 'bodycon', 'wide-leg', 'straight-leg',
  'flared-leg', 'bootcut', 'tapered-leg', 'skinny-leg', 'barrel-leg',
  'high-rise', 'mid-rise', 'low-rise', 'cropped', 'hip-length', 'mid-thigh', 'waist-length',
  'knee-length', 'long', 'ankle-length', 'full-length', 'capri', '7/8-length', '3/4-length',
  'mini', 'midi', 'maxi', 'tea-length', 'floor-length', 'long-sleeve', 'short-sleeve',
  'cap-sleeve', '3/4-sleeve', 'sleeveless',
  'spaghetti-strap', 'thick-strap', 'racerback', 'one-shoulder', 'strapless',
  'peplum', 'asymmetrical-hem', 'v-neck', 'boat-neck', 'mock-neck', 'turtleneck',
  'crew-neck', 'scoop-neck', 'scoop', 'square-neck', 'sweetheart', 'off-the-shoulder',
  'halter-neck', 'cowl-neck', 'hooded', 'collared', 'collarless', 'lapel',
  'flat-heel', 'low-heel', 'mid-heel', 'high-heel', 'platform', 'mid-calf', 'knee-high', 'over-the-knee', 'other',
] as const;

export const FITS = [
  'second-skin', 'slim', 'regular', 'relaxed', 'oversized', 'tailored', 'other',
] as const;

/** How warm it is to wear, which is not the same as how heavy it is: a thin down jacket is warm. */
export const WARMTHS = ['lightweight', 'medium', 'warm'] as const;

export const SHEERNESSES = ['opaque', 'semi-sheer', 'sheer'] as const;

/**
 * How the person wears it with other tops: over another top, under one, or both. Coats and jackets go on top anyway, so
 * they do not count. Only the person knows, so no AI fills it in.
 */
export const LAYERINGS = ['over', 'under', 'both', 'alone'] as const;

/** How long the person can wear it before it bothers them. Only they know, so no AI fills it in. */
export const COMFORTS = ['all-day', 'few-hours', 'few-minutes'] as const;

/** When a piece that is comfortable for only a few minutes may still be worn. */
export const WEARABLE_WHENS = ['layer-under', 'little-walking', 'special-occasion', 'asked-for'] as const;

export const FORMALITIES = [
  'casual', 'smart-casual', 'business-casual', 'business-formal', 'evening', 'formal',
  'athleisure', 'other',
] as const;

export const STYLE_TAGS = [
  'minimalist', 'classic', 'modern', 'trendy', 'edgy', 'boho', 'preppy', 'athleisure',
  'streetwear', 'romantic', 'feminine', 'masculine', 'androgynous', 'workwear', 'vintage', 'sporty',
  'heritage', 'other',
] as const;

export const SEASONS = [
  'spring', 'summer', 'fall', 'winter', 'all-season',
] as const;

export const OCCASIONS = [
  'work', 'weekend', 'date', 'family', 'travel', 'party', 'formal-event', 'outdoor', 'athletic',
  'lounging', 'wedding', 'other',
] as const;
