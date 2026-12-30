import type { WardrobeColorOption, WardrobeItem } from '../../domain';
import {
  type Idea, LONG_COAT, SHINY, TO_THE_HIP_OR_LONGER, TO_THE_HIP_OR_SHORTER, TO_THE_WAIST, hasFabric, hasShape, isBlack,
  isBlazer, isDressyShorts, isFuzzy, isKnit, isLongSheerSkirt, isLongSkirt, isNarrowPants, isRoomy, isSheer,
  isShirt, isSportswear, isTop, isWarmCoat, standsOutFrom,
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
    name: 'one color at both ends of the outfit',
    how: 'the same color at both ends of the outfit, with only plain neutrals between them',
    boldness: 'balanced',
    suits: item => isTop(item) || item.category === 'Outerwear',
    goesWith: (shoes, item) =>
      shoes.category === 'Shoes' &&
      COLOR_FAMILIES.some(family => [shoes, item].every(({ colors }) => family.some(color => colors?.includes(color)))),
  },
  {
    name: 'two dark colors in place of black',
    how: 'two different dark colors side by side in place of black, with black shoes',
    boldness: 'balanced',
    isColorful: true,
    suits: item => (isTop(item) || item.category === 'Outerwear') && isDark(item),
    goesWith: (bottom, item) => bottom.category === 'Bottoms' && isDark(bottom) && standsOutFrom(bottom, item),
  },
  {
    name: 'all black in different textures',
    how: 'all black, with every texture different: fuzzy next to shiny, and a third that is smooth or matte',
    boldness: 'balanced',
    to: 65,
    suits: item => isKnit(item) && isBlack(item) && isFuzzy(item),
    goesWith: bottom => bottom.category === 'Bottoms' && isBlack(bottom) && hasFabric(bottom, SHINY),
  },
  {
    name: 'stripes with stripes',
    how: 'stripes with stripes, all running the same way',
    boldness: 'bold',
    from: 55,
    suits: item => isTop(item) && item.pattern === 'striped' && !isSheer(item),
    goesWith: (bottom, item) =>
      bottom.category === 'Bottoms' && bottom.pattern === 'striped' && Boolean(bottom.colors?.some(color => item.colors?.includes(color))),
  },
  {
    name: 'all the volume on top',
    how: 'all the volume on top, and slim legs in the tall boots: a short skirt or shorts with tights, never joggers',
    boldness: 'balanced',
    from: 45,
    to: 65,
    suits: item => /\b(balloon|puff|bishop)/i.test(item.title) || (item.category === 'Outerwear' && item.fit === 'oversized'),
    goesWith: boots => boots.category === 'Shoes' && hasShape(boots, 'knee-high', 'over-the-knee'),
  },
  {
    name: 'a short jacket over a longer blazer',
    how: 'the short jacket open over the longer blazer, so that the lapels and hem of the blazer show',
    boldness: 'bold',
    from: 40,
    to: 60,
    // A slim jacket does not close or move over a blazer
    suits: item => item.subCategory === 'Jacket' && hasShape(item, ...TO_THE_WAIST) && !hasShape(item, 'hooded') && isRoomy(item),
    goesWith: (blazer, item) =>
      isBlazer(blazer) && hasShape(blazer, ...TO_THE_HIP_OR_LONGER) && !/balloon|puff/i.test(blazer.title) && standsOutFrom(blazer, item),
  },
  {
    name: 'a leather jacket under a long coat',
    how: 'the leather jacket or blazer under the long coat, both open so that both show, over a sweater',
    boldness: 'balanced',
    // Both are open, so it is not for the cold
    from: 40,
    to: 55,
    suits: item => (item.subCategory === 'Jacket' || isBlazer(item)) && hasFabric(item, ['leather', 'suede']),
    goesWith: coat =>
      coat.category === 'Outerwear' && coat.warmth === 'warm' && hasShape(coat, ...LONG_COAT) && !hasFabric(coat, ['leather', 'suede']),
  },
  {
    name: 'sheer sleeves under short ones',
    how: 'the sheer sleeves showing under the short ones, with the top one closed over the chest',
    boldness: 'surprise',
    from: 50,
    to: 75,
    suits: item => isTop(item) && isSheer(item) && item.layering !== 'alone' && item.fit === 'slim' && hasShape(item, 'long-sleeve'),
    goesWith: top => isTop(top) && top.layering !== 'alone' && !isSheer(top) && hasShape(top, 'short-sleeve') && top.pattern !== 'solid',
  },
  {
    name: 'a see-through skirt over shorts or trousers',
    how: 'the see-through skirt over the shorts or narrow trousers, with tights when it is cold',
    boldness: 'bold',
    from: 33,
    to: 85,
    suits: isLongSheerSkirt,
    goesWith: bottom => isDressyShorts(bottom) || isNarrowPants(bottom),
  },
  // In the cold a closed coat hides most ideas. These show below or around it
  {
    name: 'a longer jacket under a short coat',
    how: 'the longer, slimmer jacket under the short, roomy coat, so that its hem hangs out below',
    boldness: 'balanced',
    from: 10,
    to: 50,
    suits: item =>
      item.category === 'Outerwear' && ['slim', 'tailored'].includes(item.fit ?? '') && hasShape(item, 'mid-thigh') && !/balloon|puff/i.test(item.title),
    goesWith: (coat, jacket) => isWarmCoat(coat) && isRoomy(coat) && hasShape(coat, ...TO_THE_HIP_OR_SHORTER) && standsOutFrom(coat, jacket),
  },
  {
    name: 'a shirt hem below a sweater',
    how: 'the long shirt hanging out below the shorter sweater, with its collar out, under a coat worn open or shorter than the shirt',
    boldness: 'balanced',
    from: 10,
    to: 50,
    suits: item => isShirt(item) && hasShape(item, 'long-sleeve') && hasShape(item, 'mid-thigh', 'long'),
    goesWith: (sweater, shirt) => isKnit(sweater) && hasShape(sweater, ...TO_THE_WAIST) && sweater.layering !== 'under' && standsOutFrom(sweater, shirt),
  },
  {
    name: 'a long skirt below a shorter coat',
    how: 'the long skirt hanging well below the shorter, heavier coat, with chunky boots, and warm tights and no pants under it',
    boldness: 'balanced',
    from: 20,
    to: 50,
    suits: item => isLongSkirt(item) && !isSheer(item) && item.warmth !== 'lightweight',
    goesWith: coat => isWarmCoat(coat) && hasShape(coat, ...TO_THE_HIP_OR_SHORTER, 'mid-thigh', 'knee-length'),
  },
  {
    name: 'very wide pants under a short coat',
    how: 'very wide pants under the short, roomy coat, so that all the shape is below it, with chunky boots',
    boldness: 'balanced',
    from: 10,
    to: 50,
    suits: item => isWarmCoat(item) && isRoomy(item) && hasShape(item, ...TO_THE_HIP_OR_SHORTER),
    goesWith: pants =>
      pants.category === 'Bottoms' && hasShape(pants, 'wide-leg', 'barrel-leg') && !isSportswear(pants) && pants.warmth !== 'lightweight',
  },
  {
    name: 'shiny pants below a heavy coat',
    how: 'the fluid, shiny pants moving below the heavy, matte coat',
    boldness: 'balanced',
    from: 33,
    to: 50,
    suits: item => item.subCategory === 'Pants' && hasFabric(item, SHINY) && hasShape(item, 'full-length'),
    goesWith: coat => isWarmCoat(coat) && !hasFabric(coat, SHINY),
  },
];
