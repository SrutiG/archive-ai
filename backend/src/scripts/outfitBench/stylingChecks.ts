import type { WardrobeItem } from '../../domain';
import { isTooShortToTuck } from '../../domain/hemPosition';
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
];
