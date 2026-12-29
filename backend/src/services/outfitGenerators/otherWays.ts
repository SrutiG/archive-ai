import type { WardrobeItem } from '../../domain';
import { isPants, isSkort } from '../../domain/outfitChecks';
import {
  type Idea, BELOW_THE_KNEE, TO_THE_HIP_OR_LONGER, hasFabric, hasShape, isBlazer, isCardigan, isDelicate, isFittedTop,
  isKnit, isLongSheerSkirt, isNarrowPants, isRoomy, isScarf, isSheer, isShirt, isSilkScarf, isSlimTop, isSportswear,
  isTee, isTop, standsOutFrom,
} from './pieceKinds';

const isCuff = ({ category, title }: WardrobeItem): boolean => category === 'Jewelry' && /\bcuffs?\b/i.test(title) && !/\bear/i.test(title);

/** Each wears a piece in a way that it was not made for. */
export const OTHER_WAYS: Idea[] = [
  {
    how: 'as a headscarf, knotted at the nape, with no hat',
    from: 33,
    to: 80,
    suits: item => isScarf(item) && item.warmth !== 'warm',
  },
  {
    how: 'over the coat, across the front of the neck with both ends thrown behind like a cape',
    to: 50,
    suits: item => isScarf(item) && item.warmth !== 'lightweight',
  },
  {
    how: 'as a wide sash at the waist, over a shirt or dress',
    from: 33,
    suits: item => isScarf(item) && item.warmth === 'lightweight',
  },
  {
    how: 'only the top three buttons fastened and the ones below undone, so that it opens in an upside-down V over a high waist, with a slim top under it if it is sheer',
    from: 60,
    to: 85,
    suits: item => isShirt(item) && item.layering !== 'under' && !hasShape(item, 'cropped'),
  },
  {
    how: 'tied by its sleeves at the waist as an overskirt over pants, with another top on',
    from: 33,
    to: 85,
    suits: item => isShirt(item) && hasShape(item, 'long-sleeve') && hasShape(item, ...TO_THE_HIP_OR_LONGER),
  },
  {
    how: 'back to front, buttoned down the back, over a slim top if it is sheer',
    from: 33,
    to: 80,
    suits: item => isShirt(item) && !hasShape(item, 'cropped') && (isRoomy(item) || item.fit === 'regular'),
  },
  {
    how: 'diagonally across the body over a slim top, with the sleeves knotted at the hip',
    from: 33,
    to: 65,
    suits: item => isKnit(item) && item.layering !== 'under' && !isSheer(item) && !hasShape(item, 'cropped'),
  },
  {
    how: 'back to front over a slim top, buttoned down the back',
    to: 65,
    suits: item => isCardigan(item) && !/\bzip|open.front/i.test(`${item.title} ${item.description ?? ''}`),
  },
  {
    how: 'upside down over a slim top, so that the hem becomes a big collar, only if it is soft and drapey',
    from: 33,
    to: 65,
    suits: item => isCardigan(item) && isRoomy(item),
  },
  {
    how: 'gathered to one side at the waist with a hidden safety pin',
    to: 60,
    suits: item => isKnit(item) && isRoomy(item) && !isCardigan(item) && !isSheer(item) && !hasShape(item, 'cropped'),
  },
  {
    how: 'pinned up at one hip with a hidden safety pin, so that the pants under it show',
    from: 10,
    to: 65,
    suits: item =>
      item.subCategory === 'Skirt' && hasShape(item, ...BELOW_THE_KNEE) && item.fit !== 'slim' && !isSheer(item) && !isDelicate(item),
    goesWith: isNarrowPants,
  },
  {
    how: 'over a shirt, whose collar and sleeves show',
    from: 45,
    to: 85,
    suits: isFittedTop,
    goesWith: isShirt,
  },
  {
    how: 'over a long-sleeved shirt, whose collar, cuffs and hem show',
    from: 45,
    to: 75,
    suits: isTee,
    goesWith: item => isShirt(item) && hasShape(item, 'long-sleeve'),
  },
  {
    how: 'as an extra layer over pants, which show below it',
    from: 10,
    to: 70,
    suits: item => item.subCategory === 'Skirt' && hasShape(item, 'mini', 'mid-thigh', 'knee-length') && !isSkort(item),
    goesWith: item => isPants(item) && !isSportswear(item) && !hasShape(item, 'mini'),
  },
  {
    how: 'two of them crossed over each other at the waist, over a closed coat or knit that has no belt of its own',
    to: 60,
    suits: item => item.subCategory === 'Belt',
    piecesNeeded: 2,
  },
  {
    how: 'with the collar up, held closed at the neck as a funnel, over a top without a collar',
    from: 45,
    to: 65,
    suits: item => isBlazer(item) && hasShape(item, 'lapel') && !isDelicate(item),
  },
  {
    how: 'folded into a flat, wide band around the waist and tied behind, like a cummerbund, over the closed coat',
    from: 33,
    to: 65,
    suits: item => isKnit(item) && !isRoomy(item) && !isSheer(item) && !hasShape(item, 'cropped'),
    goesWith: (coat, knit) => coat.subCategory === 'Trench' && !isDelicate(coat) && standsOutFrom(coat, knit),
  },
  {
    how: 'on top of the shirt or slim top, like a vest, and not under it',
    from: 45,
    to: 75,
    suits: item => isTop(item) && hasFabric(item, ['lace']) && hasShape(item, 'sleeveless', 'spaghetti-strap'),
    goesWith: (top, lace) => isSlimTop(top) && top.layering !== 'alone' && !isSheer(top) && hasShape(top, 'long-sleeve') && standsOutFrom(top, lace),
  },
  {
    how: 'unbuttoned halfway and pushed back off both shoulders, over the fitted tank or corset',
    from: 68,
    suits: item => isShirt(item) && isRoomy(item) && !hasShape(item, 'cropped'),
    goesWith: (tank, shirt) => isSlimTop(tank) && tank.subCategory === 'Tanks & Camis' && !isSheer(tank) && standsOutFrom(tank, shirt),
  },
  {
    how: 'with its collar pulled out flat on top of the blazer lapels, and its cuffs folded back over the sleeves',
    from: 45,
    to: 70,
    suits: item => isShirt(item) && hasShape(item, 'collared') && hasShape(item, 'long-sleeve'),
    goesWith: (blazer, shirt) => isBlazer(blazer) && hasShape(blazer, 'lapel') && standsOutFrom(blazer, shirt),
  },
  {
    how: 'folded and tied at the back as a bandeau over the slim top, under an open jacket or blazer',
    from: 45,
    to: 80,
    suits: isSilkScarf,
    goesWith: top => isSlimTop(top) && top.layering !== 'alone' && !isShirt(top),
  },
  {
    how: 'folded into a long strip and knotted under the shirt collar as a loose necktie',
    from: 40,
    to: 75,
    suits: isSilkScarf,
    goesWith: shirt => isShirt(shirt) && hasShape(shirt, 'collared'),
  },
  {
    how: 'with the bib folded down over the hips and the straps tied around the waist as a belt, under a slim top',
    suits: item => item.subCategory === 'Overalls',
  },
  {
    how: 'pulled up to the bust as a strapless dress over the slim top, with a belt at the waist, only if its waistband fits there',
    from: 55,
    to: 80,
    suits: item => item.subCategory === 'Skirt' && hasShape(item, ...BELOW_THE_KNEE) && item.fit !== 'slim' && !isSheer(item),
    goesWith: top => isSlimTop(top) && top.layering !== 'alone' && hasShape(top, 'long-sleeve', 'short-sleeve'),
  },
  {
    how: 'tied around the waist by its sleeves, so that it hangs open like a long overskirt over the pants',
    // Warm enough to go without the coat
    from: 58,
    to: 75,
    suits: item => (item.subCategory === 'Trench' || item.subCategory === 'Coat') && item.warmth !== 'warm' && !isDelicate(item),
    goesWith: item => isPants(item) && !isSportswear(item) && !hasShape(item, 'wide-leg'),
  },
  {
    how: 'over the long see-through skirt, which shows below it, with tights',
    from: 33,
    to: 70,
    suits: item => item.subCategory === 'Skirt' && hasShape(item, 'mini', 'mid-thigh') && !isSkort(item),
    goesWith: isLongSheerSkirt,
  },
  {
    how: 'tucked into the tall laced boots, with the fabric falling over the top of them',
    to: 70,
    suits: item => item.subCategory === 'Pants' && hasShape(item, 'wide-leg') && !isSportswear(item) && !isDelicate(item),
    goesWith: boots => boots.subCategory === 'Boots' && hasShape(boots, 'mid-calf', 'knee-high') && /combat|lace\b|lace-?up/i.test(boots.title),
  },
  {
    how: 'on top of the fabric: a wrist cuff around the sleeve, or a neck cuff around the high collar',
    // Below this, a coat hides it
    from: 55,
    to: 75,
    suits: isCuff,
    goesWith: (top, cuff) =>
      isSlimTop(top) && !isSheer(top) && (/neck/i.test(cuff.title) ? hasShape(top, 'turtleneck', 'mock-neck') : hasShape(top, 'long-sleeve')),
  },
];
