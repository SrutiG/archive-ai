import type { WardrobeItem, WornPiece } from '../../domain';
import { canBeWornTogether, layersPieceWornAlone } from '../../domain/outfitChecks';
import { COMBINATIONS } from './combinations';
import { OTHER_WAYS } from './otherWays';
import type { Idea, IdeaBoldness, OtherWay } from './pieceKinds';

/** An idea for an outfit, and the pieces of this wardrobe that could show it. */
export interface WayToWear {
  how: string;
  boldness: IdeaBoldness;
  pieces: PieceToWear[];
  /** True when the idea is in which pieces go together, and each is worn the usual way. */
  isCombination: boolean;
  /** The same for ideas that look alike. */
  seenAs?: RegExp;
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
  /** For each outfit that they were shown, latest first: the pieces worn in another way. */
  shownWays: WornPiece[][];
  boldness: IdeaBoldness;
}

/** What to use when there are too few ideas as bold as asked. Never a bolder one, and a milder one needs something added. */
const MILDER: Record<IdeaBoldness, IdeaBoldness | undefined> = { surprise: 'bold', bold: 'balanced', balanced: undefined };

/**
 * Up to `count` ideas that this wardrobe, the weather and the boldness allow, different ones each time. Those as bold
 * as asked come first. The AI does not look for them by itself: asked to wear a piece in another way, it did so in none
 * of 134 outfits.
 */
export function pickWaysToWear(occasion: Occasion, count: number): WayToWear[] {
  const otherWays = findRested(occasion);
  const combinations = findPossible(COMBINATIONS, occasion, true);
  const pickAt = (level: IdeaBoldness | undefined, wanted: number) => {
    const isAtLevel = ({ boldness }: WayToWear) => boldness === level;
    return mix(otherWays.filter(isAtLevel), combinations.filter(isAtLevel), wanted);
  };
  const asBold = pickAt(occasion.boldness, count);
  return [...asBold, ...pickAt(MILDER[occasion.boldness], count - asBold.length)];
}

/** At least half of them other ways to wear a piece, when there are enough. */
function mix(otherWays: WayToWear[], combinations: WayToWear[], count: number): WayToWear[] {
  const mostCombinations = Math.max(Math.floor(count / 2), count - otherWays.length);
  const chosen = pickRandom(combinations, mostCombinations);
  return pickRandom([...pickRandom(otherWays, count - chosen.length), ...chosen], count);
}

/** About eight sets. Seeing the same idea in every few sets makes it stale. */
const OUTFITS_BEFORE_AN_IDEA_RETURNS = 40;
/** How much sooner it returns when there is too little else. */
const SHORTER_REST = 5;
/** With fewer, a set in cold weather would have hardly any idea in it. */
const FEWEST_OTHER_WAYS = 2;
/** After this many times, an idea is one step less bold for this person. */
const TIMES_UNTIL_FAMILIAR = 3;

const wasShown = ({ seenAs }: OtherWay, ways: WornPiece[]): boolean => ways.some(({ how }) => seenAs.test(how));

/** The ideas that they were shown lately, whichever piece they were about. */
export const findRecentWays = (shownWays: WornPiece[][]): OtherWay[] =>
  OTHER_WAYS.filter(way => shownWays.slice(0, OUTFITS_BEFORE_AN_IDEA_RETURNS).some(ways => wasShown(way, ways)));

/** Leaves out the ideas and the pieces that they lately saw. If too little is left, those that rested longest return first. */
function findRested(occasion: Occasion): WayToWear[] {
  const { shownWays, wardrobe } = occasion;
  const ideas = OTHER_WAYS.map(way => ({ ...way, boldness: afterSeeing(way, shownWays) }));
  const findUnseenIn = (outfits: WornPiece[][]) => {
    const restingPieces = outfits.flat().map(({ itemId }) => itemId);
    const rested = ideas.filter(way => !outfits.some(ways => wasShown(way, ways)));
    return findPossible(rested, { ...occasion, wardrobe: wardrobe.filter(({ id }) => !restingPieces.includes(id)) }, false);
  };
  let rest = Math.min(shownWays.length, OUTFITS_BEFORE_AN_IDEA_RETURNS);
  let ways = findUnseenIn(shownWays.slice(0, rest));
  while (ways.length < FEWEST_OTHER_WAYS && rest > 0) {
    rest = Math.max(0, rest - SHORTER_REST);
    ways = findUnseenIn(shownWays.slice(0, rest));
  }
  const shuffled = pickRandom(ways, ways.length);
  return shuffled.filter(({ seenAs }, index) => shuffled.findIndex(other => other.seenAs === seenAs) === index);
}

/** What was a surprise the first time is not one the fourth time. */
function afterSeeing(way: OtherWay, shownWays: WornPiece[][]): IdeaBoldness {
  const timesSeen = shownWays.filter(ways => wasShown(way, ways)).length;
  let { boldness } = way;
  for (let step = TIMES_UNTIL_FAMILIAR; step <= timesSeen; step += TIMES_UNTIL_FAMILIAR) {
    boldness = MILDER[boldness] ?? boldness;
  }
  return boldness;
}

function findPossible(ideas: Array<Idea & Partial<OtherWay>>, { wardrobe, selectedItems, prompt = '', onlyLikesBlack, boldness: asked }: Occasion, isCombination: boolean): WayToWear[] {
  const fahrenheit = readFahrenheit(prompt) ?? USUAL_FAHRENHEIT;
  const canJoin = (...items: WardrobeItem[]) => canBeWornTogether([...new Set([...selectedItems, ...items])]);
  const candidates = wardrobe.filter(item => item.comfort !== 'few-minutes' && canJoin(item));
  return ideas
    .filter(({ boldness }) => boldness === asked || boldness === MILDER[asked])
    .filter(({ isColorful }) => !(isColorful && onlyLikesBlack))
    .filter(({ from = -Infinity, to = Infinity }) => fahrenheit >= from && fahrenheit <= to)
    .flatMap(({ how, boldness, seenAs, suits, goesWith, piecesNeeded = 1 }) => {
      const pieces = candidates.filter(suits).flatMap(item => {
        if (!goesWith) return [{ item, goesWith: [] }];
        const others = candidates.filter(
          other => other !== item && goesWith(other, item) && canJoin(item, other) && !layersPieceWornAlone([item, other])
        );
        return others.length > 0 ? [{ item, goesWith: pickRandom(others, PIECES_NAMED) }] : [];
      });
      return pieces.length >= piecesNeeded ? [{ how, boldness, pieces: pickRandom(pieces, PIECES_NAMED), isCombination, seenAs }] : [];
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
