import type { WardrobeItem } from '../../domain';
import { isTooShortToTuck } from '../../domain/hemPosition';
import { mentionsMissingPants } from '../../domain/outfitChecks';
import { hasShape, isButtonShirt, isPuffer, isSheer, TO_THE_WAIST } from '../../services/outfitGenerators/pieceKinds';
import type { Check, CheckContext, CheckedOutfit } from './checks';

/** A top that is tied or knotted around another is not a layer, and its own step says what to do with it. */
const topsWornNormally = ({ items, worn }: CheckedOutfit): WardrobeItem[] =>
  items.filter(({ id, category }) => category === 'Tops' && !worn.some(({ itemId }) => itemId === id));

const isFitted = ({ fit }: WardrobeItem): boolean => fit === 'slim' || fit === 'second-skin';
const sleevesOf = ({ silhouettes = [] }: WardrobeItem): string | undefined => silhouettes.find(shape => /sleeve/.test(shape));

/** Two tops that nobody can tell apart once they are on. */
const looksTheSame = (top: WardrobeItem, other: WardrobeItem): boolean =>
  isFitted(top) && isFitted(other) &&
  top.colors?.[0] !== undefined && top.colors[0] === other.colors?.[0] &&
  sleevesOf(top) !== undefined && sleevesOf(top) === sleevesOf(other);

const isNamedIn = ({ title }: WardrobeItem, text: string): boolean => text.toLowerCase().includes(title.toLowerCase());

/** Pieces whose name is part of another piece's name would be found by mistake. */
const isNotWorn = (item: WardrobeItem, worn: WardrobeItem[]): boolean =>
  !worn.some(({ id, title }) => id === item.id || title.toLowerCase().includes(item.title.toLowerCase()));

const saysToTuckIn = (item: WardrobeItem, tip: string): boolean =>
  isNamedIn(item, tip) && /\btuck(ed)?\b/i.test(tip) && !/\b(un|not |never |don.t )tuck/i.test(tip);

const WRAPPED = /\brobe\b|one side (over|across) the other/i;
const SHOWS_THE_FABRIC = /strapless|back to front|backwards?\b/i;
/** How people write it in the notes on a piece. "Not sheer" and "no stretch" say the opposite. */
const STRETCHY_OR_SEE_THROUGH = /(?<!\b(not|no|isn.t|without)( \w+)? )\b(stretchy|see-through|sheer)\b/i;
const BOW_AT_THE_BACK = /ribbon.*loops|back (belt )?loops/i;
const OVER_THE_COAT = /\b(over|around)\b.*\b(coat|jacket|puffer)\b/i;

const isThinShirt = (item: WardrobeItem): boolean =>
  isButtonShirt(item) && (isSheer(item) || STRETCHY_OR_SEE_THROUGH.test(item.description ?? ''));

/** Does the advice belong to the outfit, and do its layers make sense? */
export const STYLING_CHECKS: Check<CheckedOutfit>[] = [
  {
    problem: 'two fitted tops of the same color and sleeve length',
    isBrokenBy: outfit => {
      const tops = topsWornNormally(outfit);
      return tops.some((top, index) => tops.slice(0, index).some(other => looksTheSame(top, other)));
    },
  },
  {
    problem: 'a tip about a piece that is not in the outfit',
    isBrokenBy: ({ items, tips }, { wardrobe }: CheckContext) =>
      wardrobe.some(item => isNotWorn(item, items) && tips.some(tip => isNamedIn(item, tip))),
  },
  {
    problem: 'a tip about pants when the outfit has none',
    mustNeverHappen: true,
    isBrokenBy: ({ items, tips }) => tips.some(tip => mentionsMissingPants(tip, items)),
  },
  {
    problem: 'a top under or over another that no tip mentions',
    isBrokenBy: outfit => {
      const tops = topsWornNormally(outfit);
      return tops.length > 1 && !tops.every(top => outfit.tips.some(tip => isNamedIn(top, tip)));
    },
  },
  {
    problem: 'a tip to tuck in a cropped top',
    isBrokenBy: ({ items, tips }) => items.some(item => isTooShortToTuck(item) && tips.some(tip => saysToTuckIn(item, tip))),
  },
  {
    problem: 'a shirt wrapped shut without buttons, with no top under it',
    isBrokenBy: outfit =>
      outfit.worn.some(({ how }) => WRAPPED.test(how)) && topsWornNormally(outfit).length === 0,
  },
  {
    // Tried on: every bunch and seam showed
    problem: 'a stretchy or see-through shirt worn strapless or back to front',
    isBrokenBy: ({ items, worn }) =>
      worn.some(({ itemId, how }) => SHOWS_THE_FABRIC.test(how) && items.some(item => item.id === itemId && isThinShirt(item))),
  },
  {
    problem: 'a bow at the back of the waist, under a jacket that hides it',
    isBrokenBy: ({ items, worn }) =>
      worn.some(({ how }) => BOW_AT_THE_BACK.test(how)) &&
      items.some(item => item.category === 'Outerwear' && !hasShape(item, ...TO_THE_WAIST)),
  },
  {
    // It has to come undone each time the coat comes off
    problem: 'a belt over a puffer',
    isBrokenBy: ({ items, worn }) =>
      items.some(isPuffer) &&
      worn.some(({ itemId, how }) => OVER_THE_COAT.test(how) && items.some(({ id, subCategory }) => id === itemId && subCategory === 'Belt')),
  },
];
