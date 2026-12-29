import type { WardrobeColorOption, WardrobeItem } from '../../domain';
import {
  type Idea, LONG_COAT, SHINY, TO_THE_HIP_OR_LONGER, TO_THE_HIP_OR_SHORTER, TO_THE_WAIST, hasFabric, hasShape, isBlack,
  isBlazer, isDressyShorts, isFuzzy, isKnit, isLongSheerSkirt, isNarrowPants, isRoomy, isSheer, isShirt,
  isTop, isWarmCoat, standsOutFrom,
} from './pieceKinds';

/** Shades that look like one color when they are worn at both ends of an outfit. Neutrals are too common to notice. */
const COLOR_FAMILIES: WardrobeColorOption[][] = [
  ['red', 'crimson'],
  ['burgundy', 'maroon'],
  ['purple', 'violet', 'eggplant', 'plum'],
  ['lilac', 'lavender'],
  ['green', 'emerald', 'forest', 'olive'],
  ['sage', 'mint'],
  ['blue', 'indigo'],
  ['teal', 'turquoise'],
  ['pink', 'rose', 'magenta', 'fuchsia'],
  ['yellow', 'mustard', 'gold'],
  ['orange', 'rust', 'terracotta'],
];
const DARK_COLORS: WardrobeColorOption[] = ['navy', 'eggplant', 'plum', 'burgundy', 'maroon', 'forest', 'chocolate', 'charcoal'];

function isDark({ colors }: WardrobeItem): boolean {
  return Boolean(colors?.[0] && DARK_COLORS.includes(colors[0]));
}

/** Each puts pieces together in a way that is seen at first glance. */
export const COMBINATIONS: Idea[] = [
  {
    how: 'the same color at both ends of the outfit, with only plain neutrals between them',
    suits: item => isTop(item) || item.category === 'Outerwear',
    goesWith: (shoes, item) =>
      shoes.category === 'Shoes' &&
      COLOR_FAMILIES.some(family => [shoes, item].every(({ colors }) => family.some(color => colors?.includes(color)))),
  },
  {
    how: 'two different dark colors side by side in place of black, with black shoes',
    isColorful: true,
    suits: item => (isTop(item) || item.category === 'Outerwear') && isDark(item),
    goesWith: (bottom, item) => bottom.category === 'Bottoms' && isDark(bottom) && standsOutFrom(bottom, item),
  },
  {
    how: 'all black, with every texture different: fuzzy next to shiny, and a third that is smooth or matte',
    to: 65,
    suits: item => isKnit(item) && isBlack(item) && isFuzzy(item),
    goesWith: bottom => bottom.category === 'Bottoms' && isBlack(bottom) && hasFabric(bottom, SHINY),
  },
  {
    how: 'stripes with stripes, all running the same way',
    from: 55,
    suits: item => isTop(item) && item.pattern === 'striped' && !isSheer(item),
    goesWith: (bottom, item) =>
      bottom.category === 'Bottoms' && bottom.pattern === 'striped' && Boolean(bottom.colors?.some(color => item.colors?.includes(color))),
  },
  {
    how: 'all the volume on top, and slim legs in the tall boots: a short skirt or shorts with tights, never joggers',
    from: 45,
    to: 65,
    suits: item => /\b(balloon|puff|bishop)/i.test(item.title) || (item.category === 'Outerwear' && item.fit === 'oversized'),
    goesWith: boots => boots.category === 'Shoes' && hasShape(boots, 'knee-high', 'over-the-knee'),
  },
  {
    how: 'the short jacket open over the longer blazer, so that the lapels and hem of the blazer show',
    from: 40,
    to: 60,
    suits: item => item.subCategory === 'Jacket' && hasShape(item, ...TO_THE_WAIST) && !hasShape(item, 'hooded'),
    goesWith: (blazer, item) =>
      isBlazer(blazer) && hasShape(blazer, ...TO_THE_HIP_OR_LONGER) && !/balloon|puff/i.test(blazer.title) && standsOutFrom(blazer, item),
  },
  {
    how: 'the leather jacket under the long coat, both open so that both show, over a sweater',
    from: 35,
    to: 50,
    suits: item => item.subCategory === 'Jacket' && hasFabric(item, ['leather', 'suede']),
    goesWith: coat =>
      coat.category === 'Outerwear' && coat.warmth === 'warm' && hasShape(coat, ...LONG_COAT) && !hasFabric(coat, ['leather', 'suede']),
  },
  {
    how: 'the sheer sleeves showing under the short ones, with the top one closed over the chest',
    from: 50,
    to: 75,
    suits: item => isTop(item) && isSheer(item) && item.layering !== 'alone' && item.fit === 'slim' && hasShape(item, 'long-sleeve'),
    goesWith: top => isTop(top) && top.layering !== 'alone' && !isSheer(top) && hasShape(top, 'short-sleeve') && top.pattern !== 'solid',
  },
  {
    how: 'the see-through skirt over the shorts or narrow trousers, with tights when it is cold',
    from: 33,
    suits: isLongSheerSkirt,
    goesWith: bottom => isDressyShorts(bottom) || isNarrowPants(bottom),
  },
  // In the cold a closed coat hides most ideas. These hang out below it
  {
    how: 'the longer, slimmer jacket under the short, roomy coat, so that its hem hangs out below',
    from: 10,
    to: 50,
    suits: item =>
      item.category === 'Outerwear' && ['slim', 'tailored'].includes(item.fit ?? '') && hasShape(item, 'mid-thigh') && !/balloon|puff/i.test(item.title),
    goesWith: (coat, jacket) => isWarmCoat(coat) && isRoomy(coat) && hasShape(coat, ...TO_THE_HIP_OR_SHORTER) && standsOutFrom(coat, jacket),
  },
  {
    how: 'the long shirt hanging out below the shorter sweater, with its collar out, under a coat worn open or shorter than the shirt',
    from: 10,
    to: 50,
    suits: item => isShirt(item) && hasShape(item, 'long-sleeve') && hasShape(item, 'mid-thigh', 'long'),
    goesWith: (sweater, shirt) => isKnit(sweater) && hasShape(sweater, ...TO_THE_WAIST) && sweater.layering !== 'under' && standsOutFrom(sweater, shirt),
  },
];
