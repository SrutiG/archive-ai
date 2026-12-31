import { isPants } from '../../domain/outfitChecks';
import {
  type OtherWay, hasBeltLoops, hasShape, hasStretchyWaist, isDelicate, isDressyShorts, isFullSkirt, isKnit, isNarrowPants, isRoomy, isScarf, isSheer,
  isShortSkirt, isSilkScarf, isSkinnyBelt, isSlimTop, isSportswear, reaches,
} from './pieceKinds';
import { STRAPLESS } from './seenAs';

export const FIND_A_RIBBON = 'Any ribbon will do: one from a gift box, a spare shoelace, or a meter of satin ribbon from a craft or fabric store.';

export const SKIRT_AND_PANTS_WAYS: OtherWay[] = [
  {
    name: 'a skirt as a cape',
    how: 'around the shoulders as a cape, with the waistband closed at the neck, over long sleeves and pants',
    steps:
      'Open the skirt and lay it around your shoulders. Close the waistband at the front of your neck, or pin it to your top if it is too wide.',
    boldness: 'surprise',
    seenAs: /waistband.*neck/i,
    from: 50,
    to: 68,
    // A zipped skirt is a tube, which cannot be laid around the shoulders
    suits: item => isFullSkirt(item) && /\bwrap|button|snap/i.test(`${item.title} ${item.description ?? ''}`),
  },
  {
    name: 'a skirt as a strapless top or dress',
    how: 'pulled up over the bust as a strapless top, over the slim long-sleeved top and with pants',
    steps: 'Pull the skirt up until the waistband sits above your bust, over the slim top. Turn the zipper to your side or back. It only works if the waistband stretches over your bust and is still snug.',
    boldness: 'surprise',
    seenAs: STRAPLESS,
    from: 50,
    to: 75,
    suits: item => isShortSkirt(item) && !isSheer(item) && hasStretchyWaist(item),
    goesWith: top => isSlimTop(top) && top.layering !== 'alone' && hasShape(top, 'long-sleeve'),
  },
  {
    name: 'a long skirt knotted at one side',
    how: 'with its hem knotted at one knee, so that it is shorter on that side',
    steps: 'Take the hem at one side, twist the fabric until it is firm and tie it in a knot at your knee. If the fabric is too thick for a knot, hold the twist with a hair tie and turn it under.',
    boldness: 'surprise',
    seenAs: /knot\w* .*knee/i,
    from: 60,
    suits: item => isFullSkirt(item) && item.warmth === 'lightweight',
  },
  {
    name: 'the front of a skirt tucked up',
    how: 'with the front hem tucked up into the waistband, so that it falls in loops over the slim pants or tights under it',
    steps: 'Take the front hem in two places, about a hand apart, and tuck both into the waistband. Pull the folds between them loose, so that they fall in soft loops.',
    boldness: 'surprise',
    seenAs: /front hem|falls? in loops/i,
    from: 40,
    to: 70,
    suits: item => isFullSkirt(item) && item.warmth !== 'warm',
  },
  {
    name: 'loose pants tied in with a bow behind',
    how: 'pulled in behind with a ribbon through the two back belt loops, tied in a bow, with a top that ends above it',
    steps: `Thread a ribbon through the two belt loops at your back, pull until the waist fits, and tie a bow. ${FIND_A_RIBBON}`,
    boldness: 'surprise',
    seenAs: /ribbon.*loops|back (belt )?loops/i,
    from: 50,
    suits: item => item.subCategory === 'Pants' && isRoomy(item) && hasBeltLoops(item),
  },
  {
    name: 'pants tied in at the ankles',
    how: 'with each hem tied in at the ankle with a ribbon, so that the legs balloon over the shoes',
    steps: `Fold the extra width of the hem to the outside of your ankle, tie a ribbon around it and pull the fabric up a little, so that it puffs over the ribbon. ${FIND_A_RIBBON}`,
    boldness: 'surprise',
    seenAs: /balloon over|ribbon.*ankle|ankles?\b.*ribbon/i,
    from: 45,
    // It keeps the air out
    to: 85,
    suits: item => item.subCategory === 'Pants' && hasShape(item, 'wide-leg') && !isSportswear(item) && !isDelicate(item) && item.fit !== 'oversized',
  },
  {
    name: 'shorts over pants',
    how: 'over the narrow pants of the same color, as one long line, with a tailored layer on top so that it looks intended',
    boldness: 'surprise',
    seenAs: /one long line|over .*narrow (pants|trousers)/i,
    from: 45,
    to: 65,
    suits: item => isDressyShorts(item) && item.fit !== 'slim',
    goesWith: (pants, shorts) => isNarrowPants(pants) && pants.colors?.[0] === shorts.colors?.[0],
  },
];

export const SCARF_AND_BELT_WAYS: OtherWay[] = [
  {
    name: 'a scarf through the belt loops',
    how: 'through the belt loops of the pants in place of a belt, knotted at one hip',
    steps:
      'Roll it into a strip and thread it through the belt loops, with the knot at one hip and the ends hanging. If it is too short to go all the way around, thread it through the loops on one side only and tie it in a small loop there.',
    boldness: 'surprise',
    seenAs: /^(?!.*(ribbon|back)).*\bbelt loops\b/i,
    from: 45,
    suits: item => isSilkScarf(item) && reaches(item, 65),
    goesWith: pants => isPants(pants) && hasBeltLoops(pants),
  },
  {
    name: 'a small scarf around one ankle',
    how: 'tied around one ankle, above a low shoe, with a skirt, shorts or pants that leave the ankle free',
    steps: 'Fold it from corner to corner into a strip, wrap it around your ankle once or twice and tie a small, tight knot on the outer side. Tuck in long ends, so that you do not step on them.',
    boldness: 'surprise',
    seenAs: /around (one|the|your) ankle/i,
    from: 55,
    suits: item => isSilkScarf(item) && !reaches(item, 130),
    goesWith: shoes => shoes.category === 'Shoes' && shoes.subCategory !== 'Boots' && !hasShape(shoes, 'mid-calf', 'knee-high', 'over-the-knee'),
  },
  {
    name: 'a silk scarf over a cap',
    how: 'over the baseball cap and tied under the chin, with the brim out',
    steps: 'Put the cap on. Fold the scarf into a triangle, lay it over the cap with the long edge just behind the brim and tie the ends under your chin.',
    boldness: 'bold',
    seenAs: /over .*\bcap\b/i,
    from: 40,
    to: 75,
    suits: item => isSilkScarf(item) && reaches(item, 110),
    goesWith: cap => cap.subCategory === 'Baseball Cap',
  },
  {
    name: 'a big scarf as a tunic',
    how: 'as a tunic, around the neck with both ends spread out over the chest and a belt around them, over the turtleneck or sweater',
    steps: 'Lay the middle of the scarf behind your neck and let the ends fall down your front. Spread them over your chest and shoulders, and close a belt over everything at the waist.',
    boldness: 'surprise',
    seenAs: /tunic/i,
    from: 45,
    to: 60,
    suits: item => isScarf(item) && item.warmth !== 'lightweight' && /blanket|oversized|shawl|wrap\b/i.test(`${item.title} ${item.description ?? ''}`),
    goesWith: top => isKnit(top) && !isSheer(top),
  },
  {
    name: 'three thin belts together',
    how: 'three different thin ones stacked one above another at the waist, over a knit or a shirt and not over a blazer',
    boldness: 'surprise',
    seenAs: /stack/i,
    from: 45,
    to: 75,
    suits: isSkinnyBelt,
    piecesNeeded: 3,
  },
  {
    name: 'a scarf as a headscarf',
    how: 'as a headscarf, knotted at the nape, with no hat',
    steps:
      'Fold it into a triangle, lay the long edge along your hairline and tie the two ends behind your head, over the third. Folded into a band instead, it is a headband.',
    boldness: 'bold',
    seenAs: /headscarf|nape/i,
    guide: 'headscarf',
    from: 33,
    to: 80,
    suits: item => isScarf(item) && item.warmth !== 'warm' && reaches(item, 70),
  },
];
