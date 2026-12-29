import type { WardrobeItem } from '../../domain';
import { canBeWornTogether, layersPieceWornAlone } from '../../domain/outfitChecks';
import { COMBINATIONS } from './combinations';
import { OTHER_WAYS } from './otherWays';
import type { Idea } from './pieceKinds';

/** An idea for an outfit, and the pieces of this wardrobe that could show it. */
export interface WayToWear {
  how: string;
  pieces: PieceToWear[];
  /** True when the idea is in which pieces go together, and each is worn the usual way. */
  isCombination: boolean;
}

export interface PieceToWear {
  item: WardrobeItem;
  /** The pieces that it goes with, when only some will do. */
  goesWith: WardrobeItem[];
}

const PIECES_NAMED = 3;
/** For a request that does not say. Mild enough to leave out what only suits heat or cold. */
const USUAL_FAHRENHEIT = 60;

interface Occasion {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  prompt?: string;
  onlyLikesBlack: boolean;
  /** Item ids, latest first. */
  recentlyWornAnotherWay: string[];
}

/**
 * Up to `count` ideas that this wardrobe and the weather allow, different ones each time, and at least half of them
 * other ways to wear a piece when there are enough. The AI does not look for them by itself: asked to wear a piece in
 * another way, it did so in none of 134 outfits.
 */
export function pickWaysToWear(occasion: Occasion, count: number): WayToWear[] {
  const otherWays = pickRandom(findRested(occasion), count);
  const mostCombinations = Math.max(Math.floor(count / 2), count - otherWays.length);
  const combinations = pickRandom(findPossible(COMBINATIONS, occasion, true), mostCombinations);
  return pickRandom([...otherWays.slice(0, count - combinations.length), ...combinations], count);
}

/** With fewer, a set in cold weather would have hardly any idea in it. */
const FEWEST_OTHER_WAYS = 2;

/** Leaves out the pieces that the person lately saw worn in another way. If too little is left, the longest rested return first. */
function findRested(occasion: Occasion): WayToWear[] {
  const resting = [...occasion.recentlyWornAnotherWay];
  const findWithout = () => findPossible(OTHER_WAYS, { ...occasion, wardrobe: occasion.wardrobe.filter(({ id }) => !resting.includes(id)) }, false);
  let ways = findWithout();
  while (ways.length < FEWEST_OTHER_WAYS && resting.length > 0) {
    resting.pop();
    ways = findWithout();
  }
  return ways;
}

function findPossible(ideas: Idea[], { wardrobe, selectedItems, prompt = '', onlyLikesBlack }: Occasion, isCombination: boolean): WayToWear[] {
  const fahrenheit = readFahrenheit(prompt) ?? USUAL_FAHRENHEIT;
  const canJoin = (...items: WardrobeItem[]) => canBeWornTogether([...new Set([...selectedItems, ...items])]);
  const candidates = wardrobe.filter(item => item.comfort !== 'few-minutes' && canJoin(item));
  return ideas
    .filter(({ isColorful }) => !(isColorful && onlyLikesBlack))
    .filter(({ from = -Infinity, to = Infinity }) => fahrenheit >= from && fahrenheit <= to)
    .flatMap(({ how, suits, goesWith, piecesNeeded = 1 }) => {
      const pieces = candidates.filter(suits).flatMap(item => {
        if (!goesWith) return [{ item, goesWith: [] }];
        const others = candidates.filter(
          other => other !== item && goesWith(other, item) && canJoin(item, other) && !layersPieceWornAlone([item, other])
        );
        return others.length > 0 ? [{ item, goesWith: pickRandom(others, PIECES_NAMED) }] : [];
      });
      return pieces.length >= piecesNeeded ? [{ how, pieces: pickRandom(pieces, PIECES_NAMED), isCombination }] : [];
    });
}

/** From the words that the outfit form writes. */
function readFahrenheit(prompt: string): number | undefined {
  const [, degrees, unit] = /Temperature: (-?\d+)°([FC])/.exec(prompt) ?? [];
  if (!degrees) return undefined;
  return unit === 'C' ? (Number(degrees) * 9) / 5 + 32 : Number(degrees);
}

const pickRandom = <T>(choices: T[], count: number): T[] =>
  choices
    .map(choice => ({ choice, order: Math.random() }))
    .toSorted((a, b) => a.order - b.order)
    .slice(0, count)
    .map(({ choice }) => choice);
