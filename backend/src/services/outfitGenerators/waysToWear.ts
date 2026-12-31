import type { HowToGuide, SeenOutfit, WardrobeItem, WornPiece } from '../../domain';
import { suitsHeat } from '../../domain/hotWeather';
import { canBeWornTogether, layersPieceWornAlone } from '../../domain/outfitChecks';
import { readFahrenheit } from '../../domain/requestedTemperature';
import { COMBINATIONS } from './combinations';
import { OTHER_WAYS } from './otherWays';
import type { Idea, IdeaBoldness, OtherWay } from './pieceKinds';
import { shuffled } from '../../shared/shuffled';

/** An idea for an outfit, and the pieces of this wardrobe that could show it. */
export interface WayToWear {
  name: string;
  how: string;
  pieces: PieceToWear[];
  /** True when the idea is in which pieces go together, and each is worn the usual way. */
  isCombination: boolean;
  /** More than one when the idea takes several pieces of the same kind, such as two belts. */
  piecesNeeded: number;
  /** False when it is milder than asked, or familiar to this person, so that the outfit needs something more. */
  isBoldEnough: boolean;
  /** By two steps, such as a balanced idea in a surprise set. */
  isMuchMilder: boolean;
  /** Since the person saw it. Capped, so that everything seen long ago is as good as new. */
  outfitsSince: number;
}

export interface PieceToWear {
  item: WardrobeItem;
  /** The pieces that it goes with, when only some will do. */
  goesWith: WardrobeItem[];
}

export interface Occasion {
  wardrobe: WardrobeItem[];
  selectedItems: WardrobeItem[];
  prompt?: string;
  onlyLikesBlack: boolean;
  /** Latest first. */
  seenOutfits: SeenOutfit[];
  boldness: IdeaBoldness;
}

const PIECES_NAMED = 3;
/** For a request that does not say. Mild enough to leave out what only suits heat or cold. */
const USUAL_FAHRENHEIT = 60;
/** About eight sets. Seeing the same idea in every few sets makes it stale. */
const OUTFITS_BEFORE_AN_IDEA_IS_FRESH = 40;
/** What was a surprise the first time is not one the fourth time. */
const TIMES_UNTIL_FAMILIAR = 3;
const FROM_MILD_TO_BOLD: IdeaBoldness[] = ['balanced', 'bold', 'surprise'];

const stepsBelow = ({ boldness }: Idea, asked: IdeaBoldness): number => FROM_MILD_TO_BOLD.indexOf(asked) - FROM_MILD_TO_BOLD.indexOf(boldness);

/**
 * The ideas that this wardrobe and the weather allow, none bolder than asked. Those that the person has not seen for
 * longest come first. The AI does not look for ideas by itself: asked to wear a piece in another way, it did so in none
 * of 134 outfits.
 */
export function findWaysToWear(occasion: Occasion): WayToWear[] {
  const ways = findIdeas(occasion).flatMap((idea): WayToWear[] => {
    const steps = stepsBelow(idea, occasion.boldness);
    const pieces = steps >= 0 ? findPieces(idea, occasion) : [];
    if (pieces.length === 0) return [];
    const sightings = findSightings(idea, occasion);
    return [{
      name: idea.name,
      how: idea.how,
      pieces: pieces.slice(0, PIECES_NAMED),
      isCombination: !isOtherWay(idea),
      piecesNeeded: idea.piecesNeeded ?? 1,
      isBoldEnough: occasion.boldness === 'balanced' || (steps === 0 && sightings.length < TIMES_UNTIL_FAMILIAR),
      isMuchMilder: steps > 1,
      outfitsSince: Math.min(sightings[0] ?? Infinity, OUTFITS_BEFORE_AN_IDEA_IS_FRESH),
    }];
  });
  return shuffled(ways)
    .toSorted((a, b) => b.outfitsSince - a.outfitsSince || Number(b.isBoldEnough) - Number(a.isBoldEnough))
    .filter(({ name }, index, all) => all.findIndex(way => way.name === name) === index);
}

/** Whether the outfit has an idea as bold as asked, or milder ones that add up to it. The AI can miss what it was told to show. */
export function isAsBoldAs(asked: IdeaBoldness, { items, worn }: { items: WardrobeItem[]; worn: WornPiece[] }): boolean {
  const isSeen = (idea: Idea | OtherWay) =>
    isOtherWay(idea)
      ? worn.some(({ itemId, how }) => idea.seenAs.test(how) && items.some(item => item.id === itemId && idea.suits(item)))
      : matchPieces(idea, items).length > 0;
  const ideas = [...OTHER_WAYS, ...COMBINATIONS].filter(isSeen);
  if (ideas.some(idea => stepsBelow(idea, asked) <= 0)) return true;
  return ideas.some(idea => stepsBelow(idea, asked) === 1) && new Set(ideas.map(({ name }) => name)).size > 1;
}

/** False for a known idea on a piece that cannot do it, such as a knot in a narrow skirt. */
export function canBeWornLike({ how, item }: { how: string; item: WardrobeItem }): boolean {
  const ideas = OTHER_WAYS.filter(({ seenAs }) => seenAs.test(how));
  return ideas.length === 0 || ideas.some(({ suits }) => suits(item));
}

/** The other ways to wear a piece that suit the weather and that they saw lately, whichever piece it was. */
export function nameWaysSeenLately(occasion: Occasion): string[] {
  const seenLately = findIdeas(occasion).filter(
    idea => isOtherWay(idea) && findSightings(idea, occasion).some(outfitsSince => outfitsSince < OUTFITS_BEFORE_AN_IDEA_IS_FRESH)
  );
  return [...new Set(seenLately.map(({ name }) => name))];
}

const findWay = ({ how, item }: { how: string; item: WardrobeItem }): OtherWay | undefined =>
  OTHER_WAYS.find(way => way.seenAs.test(how) && way.suits(item));

/** Looked up each time and not stored, so that outfits from before a guide was drawn have it too. */
export function addGuides(worn: WornPiece[], items: WardrobeItem[]): Array<WornPiece & { guide?: HowToGuide }> {
  return worn.map(piece => {
    const item = items.find(({ id }) => id === piece.itemId);
    return { ...piece, guide: item && findWay({ how: piece.how, item })?.guide };
  });
}

/** What to do with each piece, followed by the steps when it is an idea that needs them. */
export function explainWorn(pieces: Array<{ how: string; item: WardrobeItem }>): string[] {
  const all = pieces.map(piece => findWay(piece)?.steps);
  return pieces.map(({ how, item }, index) => {
    const steps = all[index];
    // Two belts or cardigans can share an idea
    return `${item.title}: ${steps && all.indexOf(steps) === index ? `${how.replace(/[.\s]*$/, '')}. ${steps}` : how}`;
  });
}

const temperatureOf = ({ prompt }: Occasion): number => readFahrenheit(prompt) ?? USUAL_FAHRENHEIT;

const isOtherWay = (idea: Idea | OtherWay): idea is OtherWay => 'seenAs' in idea;

/** Those that suit the weather and the person's taste. */
function findIdeas(occasion: Occasion): Array<Idea | OtherWay> {
  const { prompt = '', onlyLikesBlack } = occasion;
  const fahrenheit = temperatureOf(occasion);
  return [...OTHER_WAYS, ...COMBINATIONS]
    .filter(({ onlyFor }) => !onlyFor || onlyFor.test(prompt))
    .filter(({ isColorful }) => !(isColorful && onlyLikesBlack))
    .filter(({ from = -Infinity, to = Infinity }) => fahrenheit >= from && fahrenheit <= to);
}

/** How many outfits ago they saw the idea, for each time. An outfit does not say that it is a combination, but its clothes show it. */
function findSightings(idea: Idea | OtherWay, { seenOutfits, wardrobe }: Occasion): number[] {
  const isSeenIn = ({ itemIds, worn }: SeenOutfit) =>
    isOtherWay(idea)
      ? worn.some(({ how }) => idea.seenAs.test(how))
      : matchPieces(idea, wardrobe.filter(({ id }) => itemIds.includes(id))).length > 0;
  return seenOutfits.flatMap((outfit, index) => (isSeenIn(outfit) ? [index] : []));
}

/** Those that were not worn in another way lately come first. */
function findPieces(idea: Idea, occasion: Occasion): PieceToWear[] {
  const { wardrobe, selectedItems, seenOutfits } = occasion;
  const suitsWeather = (item: WardrobeItem) => selectedItems.includes(item) || suitsHeat(item, temperatureOf(occasion));
  const canJoin = (...items: WardrobeItem[]) => canBeWornTogether([...new Set([...selectedItems, ...items])]);
  const candidates = wardrobe.filter(item => item.comfort !== 'few-minutes' && suitsWeather(item) && canJoin(item));
  const wornLately = seenOutfits.slice(0, OUTFITS_BEFORE_AN_IDEA_IS_FRESH).flatMap(({ worn }) => worn.map(({ itemId }) => itemId));
  const pieces = matchPieces(idea, candidates).flatMap(({ item, goesWith }) => {
    const others = goesWith.filter(other => canJoin(item, other) && !layersPieceWornAlone([item, other]));
    return idea.goesWith && others.length === 0 ? [] : [{ item, goesWith: shuffled(others).slice(0, PIECES_NAMED) }];
  });
  return shuffled(pieces).toSorted((a, b) => Number(wornLately.includes(a.item.id)) - Number(wornLately.includes(b.item.id)));
}

/** The pieces among these clothes that could show the idea. Empty when there are too few. */
function matchPieces({ suits, goesWith, piecesNeeded = 1 }: Idea, clothes: WardrobeItem[]): PieceToWear[] {
  const pieces = clothes
    .filter(suits)
    .map(item => ({ item, goesWith: goesWith ? clothes.filter(other => other !== item && goesWith(other, item)) : [] }))
    .filter(({ goesWith: others }) => !goesWith || others.length > 0);
  return pieces.length >= piecesNeeded ? pieces : [];
}
