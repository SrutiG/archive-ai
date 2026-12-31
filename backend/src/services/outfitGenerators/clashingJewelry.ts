import { breaksRule, type StyleRule } from '../../domain';
import type { GeneratedOutfit, OutfitBrief } from './outfitGenerator';

/**
 * Takes off jewelry that breaks one of the person's rules, because the outfit is good without it. Turning the whole
 * outfit down threw away good ideas over a necklace. Stays as it is when the text needs the jewelry.
 */
export function takeOffClashingJewelry(outfit: GeneratedOutfit, { styleRules, selectedItems }: OutfitBrief): GeneratedOutfit {
  return styleRules.reduce((current, rule) => takeOff(current, rule, selectedItems), outfit);
}

function takeOff(outfit: GeneratedOutfit, rule: StyleRule, selectedItems: OutfitBrief['selectedItems']): GeneratedOutfit {
  if (!breaksRule(outfit.items, rule)) return outfit;
  const jewelry = outfit.items.find(
    item => item.category === 'Jewelry' && !selectedItems.includes(item) && !breaksRule(outfit.items.filter(other => other !== item), rule)
  );
  if (!jewelry) return outfit;

  const items = outfit.items.filter(item => item !== jewelry);
  const wordsOfOthers = new Set(items.flatMap(({ title }) => wordsIn(title)));
  const ownWords = wordsIn(jewelry.title).filter(word => word.length > 3 && !wordsOfOthers.has(word));
  const mentions = (text = '') => wordsIn(text).some(word => ownWords.includes(word));
  const isNeeded = [outfit.reason, outfit.hairTip, ...outfit.worn.map(({ how }) => how)].some(mentions);
  return isNeeded || outfit.worn.some(({ itemId }) => itemId === jewelry.id)
    ? outfit
    : { ...outfit, items, tips: outfit.tips.filter(tip => !mentions(tip)) };
}

const wordsIn = (text: string): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? [];
