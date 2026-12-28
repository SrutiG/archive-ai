import { optionFinder } from './attributeKeywords';
import { CATEGORIES, type Category } from './categories';

const withPlurals = (words: string[]): string[] =>
  words.flatMap(word => [word, `${word}${/(s|sh|ch)$/.test(word) ? 'es' : 's'}`]);

/** "Short" and "flat" are missing because they mostly describe something else, such as short sleeves. */
const findCategories = optionFinder(CATEGORIES, {
  Tops: withPlurals([
    'top', 'shirt', 'blouse', 'tee', 'tank', 'camisole', 'sweater', 'cardigan', 'hoodie', 'pullover',
    'sweatshirt', 'bodysuit',
  ]),
  Bottoms: [
    ...withPlurals(['pant', 'trouser', 'jean', 'skirt', 'skort', 'legging', 'jogger', 'sweatpant', 'culotte', 'overall']),
    'shorts', 'palazzos',
  ],
  Dresses: withPlurals(['dress', 'gown', 'jumpsuit', 'romper', 'catsuit', 'unitard', 'onesie', 'coverall']),
  Outerwear: withPlurals(['jacket', 'coat', 'blazer', 'vest', 'waistcoat', 'parka', 'bomber', 'trench', 'windbreaker']),
  Shoes: [
    ...withPlurals([
      'shoe', 'boot', 'sneaker', 'heel', 'pump', 'loafer', 'sandal', 'mule', 'clog', 'oxford', 'trainer',
      'wedge', 'slipper',
    ]),
    'flats', 'hoka',
  ],
  Accessories: [
    ...withPlurals([
      'belt', 'hat', 'beanie', 'beret', 'scarf', 'watch', 'glove', 'mitten', 'headband', 'earmuff', 'ear muff',
      'ear warmer', 'shawl', 'baseball cap', 'flat cap', 'newsboy cap', 'trucker cap', 'snapback', 'visor', 'fedora',
    ]),
    'scarves', 'sunglasses',
  ],
  Bags: [...withPlurals(['bag', 'handbag', 'purse', 'clutch', 'backpack', 'tote'])],
  Jewelry: [
    ...withPlurals(['ring', 'necklace', 'bracelet', 'earring', 'pendant', 'chain', 'brooch']),
    'jewellery',
  ],
  'Underwear & Sleepwear': [
    ...withPlurals(['bra', 'pajama', 'nightgown', 'robe']),
    'underwear', 'panties', 'lingerie', 'sleepwear',
  ],
  Swimwear: withPlurals(['swimsuit', 'bikini', 'bathing suit']),
});

/** Reads the category from a product's name. The last word counts most: a shirt dress is a dress. */
export function findCategoryInTitle(title: string): Category | undefined {
  const [name] = title.split(/\s(?:with|in|for)\s|[|,–—]/i);
  return findCategories(name).at(-1) ?? findCategoryInText(title);
}

export function findCategoryInText(text = ''): Category | undefined {
  return findCategories(text)[0];
}
