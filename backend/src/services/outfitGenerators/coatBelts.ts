import type { WardrobeItem, WornPiece } from '../../domain';
import { type OtherWay, LONG_COAT, hasShape, isPuffer, isScarf } from './pieceKinds';

/** The coat stays on the whole time. */
export const OUTDOORS_ALL_THE_TIME = /\boutdoors?\b|\boutside\b|\bmarket\b|\bparade\b|\bfireworks\b/i;
/** Warmer than that, the coat comes off or is worn open. */
export const COLD_ENOUGH_TO_BELT_A_COAT = 45;

const OVER_THE_COAT = /\b(over|around)\b.*\b(coat|jacket|puffer|trench|sherpa|parka)\b/i;
/** Told on the scarf that goes under the belt. */
const BELTED_WITH_THE_COAT = /\b(coat|jacket|puffer|trench|sherpa|parka)\b.*\bbelt over\b/i;
/** It stays on the coat when the coat is taken off. */
const ON_THE_COLLAR = /\bcollar\b/i;

/** A puffer is the first thing to come off, and the belt with it. */
export const canBeBelted = (coat: WardrobeItem): boolean => coat.category === 'Outerwear' && hasShape(coat, ...LONG_COAT) && !isPuffer(coat);

/** A belt over a coat has to be undone each time the coat comes off, so it only suits a cold plan outdoors. */
export function beltsCoatThatComesOff(
  { items, worn }: { items: WardrobeItem[]; worn: WornPiece[] },
  { prompt = '', fahrenheit }: { prompt?: string; fahrenheit: number | null }
): boolean {
  const isBelt = (itemId: string) => items.some(({ id, subCategory }) => id === itemId && subCategory === 'Belt');
  const isOverTheCoat = worn.some(
    ({ itemId, how }) => BELTED_WITH_THE_COAT.test(how) || (isBelt(itemId) && OVER_THE_COAT.test(how) && !ON_THE_COLLAR.test(how))
  );
  if (!isOverTheCoat) return false;
  const staysOn = OUTDOORS_ALL_THE_TIME.test(prompt) && (fahrenheit ?? Infinity) <= COLD_ENOUGH_TO_BELT_A_COAT;
  return !staysOn || items.some(isPuffer);
}

const CROSSED_BELTS = /cross.*belt|belt.*cross|cross (it|them).*waist/i;
const CROSS_THE_BELTS =
  'Buckle one belt at your waist, a little lower on the left. Buckle the second over it, a little lower on the right, so that they cross in front.';

export const BELT_WAYS: OtherWay[] = [
  {
    name: 'a scarf flat under a belt',
    how: 'hanging flat down the front of the closed coat, with a belt over both at the waist, and a turtleneck under the coat',
    boldness: 'bold',
    seenAs: /flat down/i,
    onlyFor: OUTDOORS_ALL_THE_TIME,
    to: COLD_ENOUGH_TO_BELT_A_COAT,
    suits: item => isScarf(item) && item.warmth === 'warm',
    goesWith: canBeBelted,
  },
  {
    name: 'two crossed belts',
    how: 'crossed over a second belt at the waist, over the sweater or cardigan and never over a coat',
    steps: CROSS_THE_BELTS,
    boldness: 'surprise',
    seenAs: CROSSED_BELTS,
    // Colder than that, the coat over it has to be closed
    from: 33,
    to: 60,
    suits: item => item.subCategory === 'Belt',
    piecesNeeded: 2,
  },
  {
    name: 'two crossed belts',
    how: 'crossed over a second belt at the waist, over the closed long coat',
    steps: CROSS_THE_BELTS,
    boldness: 'surprise',
    seenAs: CROSSED_BELTS,
    onlyFor: OUTDOORS_ALL_THE_TIME,
    to: COLD_ENOUGH_TO_BELT_A_COAT,
    suits: item => item.subCategory === 'Belt',
    piecesNeeded: 2,
    goesWith: canBeBelted,
  },
];
