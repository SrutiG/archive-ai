import type { WardrobeItem } from '../../domain';
import {
  type OtherWay, TO_THE_HIP_OR_LONGER, hasShape, isButtonCardigan, isButtonShirt, isCardigan, isKnit, isLongShirt, isLoose, isRoomy, isSheer, isSlimTop,
  isTurtleneck, standsOutFrom,
} from './pieceKinds';
import { AS_A_HOOD, AS_A_SKIRT, BACK_TO_FRONT, ONE_ARM } from './seenAs';

const isWholeSweater = (item: WardrobeItem): boolean => isKnit(item) && !isCardigan(item) && !isSheer(item) && !hasShape(item, 'cropped');

/** New ways to tie or button a shirt. */
export const SHIRT_WAYS: OtherWay[] = [
  {
    name: 'a shirt pulled tight and tied behind',
    how: 'pulled tight at the waist, with the lowest buttons open and the two ends knotted at the back',
    steps:
      'Button it down to your ribs and leave the rest open. Take one end in each hand, pull them around to your back and knot them there. The front opens in a small V below the last button, so wear it with a high waist.',
    boldness: 'surprise',
    seenAs: /^(?!.*\b(sleeves?|neck)\b).*(pulled? (it )?tight|knot\w* (\w+ )*(at the back|behind))/i,
    from: 55,
    suits: item => isLongShirt(item) && isLoose(item),
  },
  {
    name: 'a shirt as a halter',
    how: 'as a halter top, buttoned under the arms with the sleeves tied behind the neck',
    steps:
      'Keep your arms out of the sleeves. Wrap the shirt around you under your arms, button it from the chest down and fold the collar in. Bring the sleeves up and tie them behind your neck, tight enough to hold it up.',
    boldness: 'surprise',
    seenAs: /halter|behind (the|your) neck/i,
    from: 70,
    suits: item => isLongShirt(item) && !isSheer(item),
  },
  {
    name: 'a shirt as a strapless top',
    how: 'as a strapless top, buttoned under the arms with the sleeves tied in a bow in front',
    steps:
      'Keep your arms out of the sleeves. Wrap the shirt around you under your arms, button it down the front and fold the collar in. Bring each sleeve straight around from its own side to the front and tie them in a tight bow over the top button. The bow holds it up, so check that it stays when you raise your arms.',
    boldness: 'surprise',
    seenAs: /bow (in|at the) front|button.*strapless|strapless.*button/i,
    guide: 'strapless-shirt',
    from: 70,
    suits: item => isLongShirt(item) && !isSheer(item),
  },
  {
    name: 'one arm out of a shirt, sweater or coat',
    how: 'with only one arm in, the other side buttoned under the arm, and the empty sleeve wrapped around the waist, over a slim top if it is cool',
    steps:
      'Put one arm in its sleeve. Pass the other side of the shirt under your other arm and button it from there down. Wrap the empty sleeve around your waist and tuck its end into your waistband.',
    boldness: 'surprise',
    seenAs: ONE_ARM,
    from: 65,
    // The free shoulder needs room, or the buttons pull
    suits: item => isLongShirt(item) && !isSheer(item) && isLoose(item),
  },
  {
    name: 'a shirt wrapped like a robe',
    how: 'wrapped like a robe, with the buttons open and one side pulled across the other and tucked in, over a slim top',
    steps:
      'Leave every button open. Pull one side across to the opposite hip and tuck it into your waistband, then lay the other side over it and tuck that in too. A belt keeps it in place.',
    boldness: 'surprise',
    seenAs: /\brobe\b|one side (over|across) the other/i,
    from: 55,
    to: 85,
    suits: item => isLongShirt(item) && isLoose(item),
  },
  {
    name: 'a shirt or cardigan as a skirt',
    how: 'buttoned around the hips as a skirt, with the sleeves tied in front, over slim pants or shorts and with another top on',
    steps:
      'Step into it with the collar at your waist and button it up the front until it is snug. Fold the collar in, then bring the sleeves forward and tie them over the top button. Check in a mirror that it stays up when you walk.',
    boldness: 'surprise',
    seenAs: AS_A_SKIRT,
    from: 60,
    to: 88,
    suits: item => isLongShirt(item) && !isSheer(item) && isLoose(item),
  },
  {
    name: 'a shirt as a little cape',
    how: 'as a little cape, with only the collar button closed and both arms out of it, over a slim top',
    steps: 'Lay it on your shoulders, close only the button at the collar and leave the sleeves hanging. Tuck nothing in, so that it moves when you walk.',
    boldness: 'surprise',
    seenAs: /little cape|collar button/i,
    from: 60,
    to: 85,
    suits: item => isButtonShirt(item) && hasShape(item, 'collared', 'long-sleeve') && hasShape(item, ...TO_THE_HIP_OR_LONGER),
  },
  {
    name: 'a shirt or cardigan back to front',
    how: 'back to front and open behind, fastened only at the neck and at the lowest button, so that the slim top appears in the gap',
    boldness: 'surprise',
    seenAs: BACK_TO_FRONT,
    from: 60,
    to: 85,
    suits: item => isButtonShirt(item) && !hasShape(item, 'cropped') && (isRoomy(item) || item.fit === 'regular'),
  },
  {
    name: 'a shirt off the shoulders',
    how: 'unbuttoned halfway and pushed back off both shoulders, with the lower buttons fastened so that it stays up, over the fitted tank or corset',
    boldness: 'bold',
    seenAs: /off (both|your) shoulders/i,
    from: 68,
    to: 85,
    suits: item => isButtonShirt(item) && isRoomy(item) && !hasShape(item, 'cropped'),
    goesWith: (tank, shirt) => isSlimTop(tank) && tank.subCategory === 'Tanks & Camis' && !isSheer(tank) && standsOutFrom(tank, shirt),
  },
];

export const KNIT_WAYS: OtherWay[] = [
  {
    name: 'a sweater as a poncho',
    how: 'as a poncho, with only the head through it, the arms coming out under the hem and the sleeves tied like a belt, over a slim top',
    steps:
      'Put your head through the neck but keep your arms inside. Push them out under the hem, so that the body of the sweater lies over your upper arms. Bring the two empty sleeves around your waist and tie them in front.',
    boldness: 'surprise',
    seenAs: /poncho/i,
    from: 45,
    to: 65,
    suits: item => isWholeSweater(item) && isRoomy(item) && !hasShape(item, 'waist-length'),
  },
  {
    name: 'a scarf or sweater as a hood',
    how: 'over the head like a hood, with the face in the turtleneck, the body falling down the back and the sleeves tied under the chin, over the coat, with no hat, earmuffs or scarf',
    steps:
      'Pull the turtleneck over your head only until it frames your face. Lift the front of the sweater up over your head, so that the whole body falls down your back over the coat. Tie the sleeves loosely under your chin.',
    boldness: 'bold',
    seenAs: AS_A_HOOD,
    to: 40,
    suits: item => isTurtleneck(item) && isWholeSweater(item) && item.warmth === 'warm',
  },
  {
    name: 'two cardigans buttoned together',
    how: 'buttoned together with the other cardigan into one huge sweater, over a slim top',
    steps:
      'Lay one open with its inside up and the other on top with its inside down. Button the first to the second along both edges. Put your arms in the sleeves of one, so that it covers your back, and let the other hang in front with its sleeves loose.',
    boldness: 'surprise',
    seenAs: /button\w* (\w+ )?together/i,
    from: 33,
    to: 65,
    suits: item => isButtonCardigan(item) && item.fit !== 'slim' && !hasShape(item, 'cropped'),
    piecesNeeded: 2,
  },
  {
    name: 'a shirt or cardigan as a skirt',
    how: 'buttoned around the hips as a skirt, with the sleeves tied in front, over slim pants or tights and with another top on',
    steps:
      'Button it, step into it with the neckline at your waist and pull it to your hips. Tie the sleeves in front, so that they hold it up like a belt. It works with a cardigan that is snug at the hips and long enough to cover them.',
    boldness: 'surprise',
    seenAs: AS_A_SKIRT,
    from: 50,
    to: 70,
    suits: item => isButtonCardigan(item) && hasShape(item, 'mid-thigh', 'long') && !isRoomy(item) && !isSheer(item),
  },
  {
    name: 'a sweater inside out',
    how: 'inside out, so that the seams and the loose threads of the pattern are the decoration',
    boldness: 'surprise',
    seenAs: /inside out/i,
    from: 33,
    to: 65,
    // Only a knitted pattern has a different inside
    suits: item => isWholeSweater(item) && !/sweatshirt/i.test(item.title) && Boolean(item.pattern) && !['solid', 'textured', 'graphic'].includes(item.pattern ?? ''),
  },
  {
    name: 'a shirt or cardigan back to front',
    how: 'back to front, so that its V opens down the back, with a necklace or a slim top in the V',
    boldness: 'bold',
    seenAs: BACK_TO_FRONT,
    from: 55,
    to: 75,
    suits: item => isKnit(item) && !isCardigan(item) && hasShape(item, 'v-neck'),
  },
  {
    name: 'one arm out of a shirt, sweater or coat',
    how: 'with only one arm in, the other one out over the slim turtleneck, and the empty sleeve wrapped across the waist',
    steps:
      'Put the sweater on, then pull one arm out through the neck opening and push that side down under your arm. Wrap the empty sleeve across your waist and tuck the end into your waistband or a belt.',
    boldness: 'bold',
    seenAs: ONE_ARM,
    from: 50,
    to: 65,
    suits: item => isWholeSweater(item) && isRoomy(item) && hasShape(item, 'v-neck', 'boat-neck', 'scoop-neck', 'off-the-shoulder'),
    goesWith: top => isSlimTop(top) && hasShape(top, 'turtleneck', 'mock-neck') && top.layering !== 'alone',
  },
  {
    name: 'a cardigan as the only top',
    how: 'fully buttoned as the only top, tucked into a high waist',
    boldness: 'balanced',
    seenAs: /as the only top|with nothing under/i,
    from: 58,
    to: 78,
    suits: item => isButtonCardigan(item) && !isRoomy(item) && item.warmth !== 'warm' && item.layering !== 'over',
  },
];
