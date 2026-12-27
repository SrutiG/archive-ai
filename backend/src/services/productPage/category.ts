const ACCESSORY_WORDS = [
  'ring', 'necklace', 'bracelet', 'earring', 'pendant', 'chain', 'jewelry', 'accessory', 'bag',
  'belt', 'hat', 'scarf', 'watch', 'sunglasses',
];
const BOTTOMS_WORDS = [
  'skirt', 'pants', 'jeans', 'trousers', 'shorts', 'leggings', 'joggers', 'sweatpants', 'culottes',
  'palazzo',
];

/** A first guess at the category, for when the AI does not give one. */
export function guessCategory(text: string): 'Accessories' | 'Bottoms' | undefined {
  if (hasAnyOf(ACCESSORY_WORDS, text)) return 'Accessories';
  return namesBottoms(text) ? 'Bottoms' : undefined;
}

export const namesBottoms = (text: string): boolean => hasAnyOf(BOTTOMS_WORDS, text);

const hasAnyOf = (words: string[], text: string): boolean => words.some(word => text.toLowerCase().includes(word));

/** The AI has called skirts and trousers tops before, so the words win in that one case. */
export function chooseCategory(fromAI: string | undefined, guess: string | undefined): string | undefined {
  return guess === 'Bottoms' && fromAI === 'Tops' ? guess : fromAI || guess;
}
