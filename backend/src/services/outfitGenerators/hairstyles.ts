import type { HairDetails } from '../../domain/hair';
import { shuffled } from '../../shared/shuffled';

/** The lengths to pick from on the profile. */
const FROM_SHORT_TO_LONG = ['Very short', 'Chin length', 'Shoulder length', 'Long', 'Very long'];

interface Hairstyle {
  name: string;
  /** The AI shortens this and fits it to the person and the outfit. */
  how: string;
  shortest: 'Very short' | 'Chin length' | 'Shoulder length' | 'Long';
  /** Too high or too thick at the back for what goes over the head. */
  needsBareHead?: true;
  /** At least the back is loose, which tangles and bunches up under what is around the neck. */
  isWornDown?: true;
  /** More than a minute or two, or more than one tie or clip. */
  takesLonger?: true;
}

/** All of them need no heat, and still look good when hair is big, frizzy or a few days from its last wash. */
const HAIRSTYLES: Hairstyle[] = [
  { name: 'pushed back', how: 'wet your hands, scrunch the front and push it back off the face with your fingers', shortest: 'Very short', isWornDown: true },
  { name: 'deep side part', how: 'flip the roots over to one side with your fingers, and tuck the smaller side behind the ear', shortest: 'Very short', isWornDown: true },
  { name: 'one side pinned back', how: 'sweep one side back above the ear and hold it with two crossed pins', shortest: 'Very short', isWornDown: true },
  { name: 'both sides twisted back', how: 'twist a small piece from each temple away from the face and pin both at the back, under the top layer', shortest: 'Chin length', isWornDown: true, takesLonger: true },
  { name: 'half up', how: 'gather only the hair above the ears, tie it loosely at the crown and pull at the top until it has height again', shortest: 'Chin length', isWornDown: true, needsBareHead: true },
  { name: 'half up in a claw clip', how: 'gather the hair above the ears, twist it once and hold it with a small claw clip', shortest: 'Chin length', isWornDown: true, needsBareHead: true },
  { name: 'half up with two small braids', how: 'braid a small piece from each temple and tie the two together at the back, over the loose hair', shortest: 'Chin length', isWornDown: true, needsBareHead: true, takesLonger: true },
  { name: 'high puff', how: 'flip the head forward, gather it loosely at the crown with one stretchy tie wrapped only twice, and let the ends fall forward', shortest: 'Chin length', needsBareHead: true },
  { name: 'low puff', how: 'gather it at the nape with a soft tie, not tight, then pull the hair apart so that it is wide and full', shortest: 'Chin length' },
  { name: 'two low puffs', how: 'part it down the middle and tie each side loosely behind the ear', shortest: 'Chin length', takesLonger: true },
  { name: 'low ponytail with the front left out', how: 'leave a piece out at each temple and tie the rest at the nape', shortest: 'Shoulder length' },
  { name: 'low side ponytail', how: 'sweep it all over one shoulder and tie it below the ear', shortest: 'Shoulder length' },
  { name: 'low bun with loose ends', how: 'gather it at the nape, pull it only halfway through the last loop of the tie and leave the ends out', shortest: 'Shoulder length' },
  { name: 'high bun', how: 'flip the head forward, gather it loosely at the crown, wind it around the tie and pin it, with a few pieces left out', shortest: 'Shoulder length', needsBareHead: true },
  { name: 'side braid', how: 'sweep it over one shoulder, braid it loosely from below the ear and tug the braid wider', shortest: 'Shoulder length', takesLonger: true },
  { name: 'two low braids', how: 'part it down the middle and braid each side loosely behind the ear', shortest: 'Shoulder length', takesLonger: true },
  { name: 'claw clip twist', how: 'gather it all at the nape, twist it upwards and clip it, with the ends falling over the top', shortest: 'Shoulder length', needsBareHead: true },
  { name: 'loose braid', how: 'braid it loosely from the nape down, then tug the braid wider', shortest: 'Long', takesLonger: true },
];

/** The ones that this hair is long enough for and that they have time for. In another order each time, because the AI prefers the first ones. */
export function describeHairstyles({ length = 'Shoulder length', hasLittleTime }: HairDetails): string[] {
  const isLongEnough = ({ shortest }: Hairstyle) => FROM_SHORT_TO_LONG.indexOf(shortest) <= FROM_SHORT_TO_LONG.indexOf(length);
  return shuffled(HAIRSTYLES)
    .filter(style => isLongEnough(style) && !(hasLittleTime && style.takesLonger))
    .map(({ name, how, needsBareHead, isWornDown }) => {
      const limits = [
        needsBareHead && 'not under a hat, beanie, cap or a hood that is up',
        isWornDown && length !== 'Very short' && 'not with a wound scarf, a turtleneck or a mock neck',
      ].filter(Boolean);
      return `- ${name}: ${how}${limits.length > 0 ? ` (${limits.join(', ')})` : ''}`;
    });
}
