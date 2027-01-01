import type { WardrobeFabricOption, WardrobeItem } from '../../domain';
import {
  type OtherWay, TO_THE_HIP_OR_LONGER, TO_THE_HIP_OR_SHORTER, hasBeltLoops, hasFabric, hasShape, isCardigan, isDressyShorts, isFittedTop, isFullSkirt, isKnit, isRoomy,
  isScarf, isSheer, isSilkScarf, isSlimTop, isWarmCoat, reaches,
} from './pieceKinds';

const STRETCHY: WardrobeFabricOption[] = ['synthetic', 'polyester', 'nylon', 'knit'];

const isHoodie = (item: WardrobeItem): boolean => /hoodie/i.test(item.title) && hasShape(item, 'hooded');
const isStretchyTop = (item: WardrobeItem): boolean => isSlimTop(item) && item.layering !== 'under' && !isSheer(item) && hasFabric(item, STRETCHY);
/** A tank is too tight and too soft to hold in a heavy sweatshirt. */
const isCorset = (item: WardrobeItem): boolean => isFittedTop(item) && !isSheer(item) && /\b(corset|bustier)\b/i.test(item.title);
const isWholeKnit = (item: WardrobeItem): boolean => isKnit(item) && !isCardigan(item) && !isSheer(item);
const isBaseballCap = ({ subCategory }: WardrobeItem): boolean => subCategory === 'Baseball Cap';
const isShortBottom = (item: WardrobeItem): boolean => item.category === 'Bottoms' && hasShape(item, 'mini', 'mid-thigh');

/** For all-day clothes when it is freezing or very hot, because few of the other ideas suit those. */
export const COLD_AND_HEAT_WAYS: OtherWay[] = [
  {
    name: 'a hoodie worn only by its hood',
    how: 'worn only by its hood, over the closed coat: the hood on the head, the arms out of its sleeves, the rest falling down the back, and its sleeves tied loosely under the chin, with another warm layer under the coat and no hat, earmuffs or scarf',
    steps:
      'Put your coat on and close it. Pull only the hood over your head and let the hoodie hang down your back. Bring its two sleeves forward and tie them once, loosely, under your chin.',
    boldness: 'surprise',
    seenAs: /by (its|the) hood\b|\bhood\b.*\barms? out\b|\barms? out\b.*\bhood\b/i,
    to: 40,
    // A long or heavy one pulls the head back
    suits: item => isHoodie(item) && item.warmth !== 'warm' && hasShape(item, ...TO_THE_HIP_OR_SHORTER),
    goesWith: isWarmCoat,
  },
  {
    name: 'a cap over a hood',
    how: 'over the hood of the hoodie, with the hood up and the brim in front, and no earmuffs',
    boldness: 'balanced',
    seenAs: /over (the|your|its) (\w+ ){0,2}hood\b/i,
    from: 20,
    to: 50,
    suits: isBaseballCap,
    goesWith: isHoodie,
  },
  {
    name: 'a scarf as a headscarf',
    how: 'as a headscarf, knotted under the chin, with the earmuffs on over it',
    steps:
      'Fold it into a triangle, lay the long edge along your hairline and tie the two ends under your chin. If they are too short, tie them behind your head, over the third. Put the earmuffs on last.',
    boldness: 'bold',
    seenAs: /headscarf.*earmuffs/i,
    to: 45,
    suits: item => isSilkScarf(item) && reaches(item, 70),
    goesWith: ({ subCategory }) => subCategory === 'Earmuffs',
  },
  {
    name: 'a corset over a sweatshirt',
    how: 'over the loose sweatshirt or sweater, so that it pulls it in and the sleeves and hem puff out',
    steps: 'Put the sweatshirt on first and the corset over it. Pull the hem and the sleeves of the sweatshirt out a little, so that they puff around the corset.',
    boldness: 'bold',
    seenAs: /over .*\b(sweatshirt|sweater)\b.*\b(puffs?|corset|pulls?)\b/i,
    from: 20,
    to: 60,
    suits: isCorset,
    goesWith: sweatshirt => isWholeKnit(sweatshirt) && isRoomy(sweatshirt),
  },
  {
    name: 'a scarf crossed over the chest',
    how: 'crossed flat over the chest and tied behind the waist, like a ballet cardigan, over the sweatshirt or sweater',
    steps:
      'Hang the scarf around your neck with both ends in front. Cross them flat over your chest, take them around your waist and knot them behind you. If they are too short to knot, tuck each end into your waistband at the side.',
    boldness: 'surprise',
    seenAs: /\bcross(ed|ing)?\b .*\bchest\b|ballet/i,
    from: 20,
    to: 55,
    suits: item => isScarf(item) && item.warmth !== 'lightweight' && reaches(item, 170),
    goesWith: isWholeKnit,
  },
  {
    name: 'a long skirt as loose pants',
    how: 'as loose, draped pants, with the back hem pulled forward between the legs and tucked into the front of the waistband',
    steps:
      'Put on slim shorts first. Reach between your legs, take the middle of the back hem and pull it forward and up. Tuck it deep into the front of the waistband, then pull the folds loose at both sides.',
    boldness: 'surprise',
    seenAs: /between (the|your) legs/i,
    from: 75,
    suits: item => isFullSkirt(item) && item.warmth === 'lightweight',
  },
  {
    name: 'sandals laced up the leg',
    how: 'each with a long ribbon through its straps, crossed up the calf and tied below the knee, with the short skirt or shorts',
    steps:
      'Pull a ribbon of about three meters under the front straps of each sandal until both ends are the same length. Cross them on the front of your leg and behind it, up to just below the knee, where the leg is narrower. Tie a double knot there, snug but not tight. Craft and fabric stores sell satin ribbon by the meter, so ask for six.',
    boldness: 'surprise',
    seenAs: /ribbon.*\b(calf|calves|knees?|up (the|your|each) leg)\b/i,
    guide: 'laced-sandals',
    from: 75,
    suits: ({ subCategory }) => subCategory === 'Sandals',
    goesWith: isShortBottom,
  },
  {
    name: 'a scarf under a cap',
    how: 'on the head and under the baseball cap, with the loose end falling over the neck to keep the sun off',
    steps:
      'Lay the scarf flat over your head, with one edge at your forehead and the rest falling behind. Put the cap on over it. Tuck the sides behind your ears and let the back hang loose over your neck.',
    boldness: 'surprise',
    seenAs: /under .*\bcap\b/i,
    from: 80,
    suits: isSilkScarf,
    goesWith: isBaseballCap,
  },
  {
    name: 'a tee as a strapless top',
    how: 'as a strapless top, pulled down under the arms with the sleeves and the neck folded inside, like a plain band, with a high waist',
    steps:
      'Put the tee on, take your arms out of the sleeves and pull it down until the neck sits under your arms. Fold the neck and the sleeves inside, flat. It only works if the tee is tight enough to stay up by itself.',
    boldness: 'bold',
    seenAs: /(fold|tuck)\w* .*\bsleeves\b.*\binside\b|\bsleeves\b.*\b(folded|tucked) inside/i,
    from: 78,
    suits: item => item.subCategory === 'Tees' && isStretchyTop(item) && item.layering !== 'alone' && !hasShape(item, 'long-sleeve'),
  },
  {
    name: 'a hem pulled through the neckline',
    how: 'with the hem at the front fed up inside and out through the neckline, so that the front is twisted and a little of the waist shows',
    steps:
      'Put the top on. Take the middle of the front hem, feed it up inside the top and pull it out through the neck. Fold it down over the neckline and pull until the front sits the way you like it.',
    boldness: 'surprise',
    seenAs: /(through|out of) (the|its|your) neck(line)?\b/i,
    from: 70,
    // A cropped one has no fabric to spare
    suits: item => isStretchyTop(item) && hasShape(item, 'short-sleeve', 'sleeveless') && hasShape(item, 'crew-neck', 'scoop-neck', 'v-neck') && hasShape(item, ...TO_THE_HIP_OR_LONGER),
  },
  {
    name: 'a small scarf hanging at one hip',
    how: 'knotted by one corner to a belt loop at one hip, or tucked into the waistband there, so that it hangs over the shorts or pants like half an apron',
    boldness: 'bold',
    seenAs: /half([- ]an?)?[- ]apron|\bbelt loop\b|\bcorner\b.*\bwaistband\b/i,
    from: 65,
    suits: isSilkScarf,
    goesWith: bottom => bottom.category === 'Bottoms' && (hasBeltLoops(bottom) || isDressyShorts(bottom)),
  },
];
