import type { SeenOutfit, WardrobeItem } from '../../domain';
import { suitsHeat } from '../../domain/hotWeather';
import { canBeWornTogether, layersPieceWornAlone } from '../../domain/outfitChecks';
import { readFahrenheit } from '../../domain/requestedTemperature';
import { COMBINATIONS } from './combinations';
import { OTHER_WAYS } from './otherWays';
import type { Idea, IdeaBoldness, OtherWay } from './pieceKinds';

/** An idea for an outfit, and the pieces of this wardrobe that could show it. */
export interface WayToWear {
  name: string;
  how: string;
  pieces: PieceToWear[];
  /** True when the idea is in which pieces go together, and each is worn the usual way. */
  isCombination: boolean;
  /** False when it is milder than asked, or familiar to this person, so that the outfit needs something more. */
  isBoldEnough: boolean;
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
/** About three sets. Sooner than that, something else is better. */
const OUTFITS_BEFORE_AN_IDEA_RETURNS = 15;
/** What was a surprise the first time is not one the fourth time. */
const TIMES_UNTIL_FAMILIAR = 3;
/**
 * A person who asks for a surprise wants to see milder ideas too, with something added to them. By freshness alone, there
 * would be none until they had seen all the bold ones.
 */
const SHARE_MILDER = 1 / 3;
const FROM_MILD_TO_BOLD: IdeaBoldness[] = ['balanced', 'bold', 'surprise'];

interface Choice {
  way: WayToWear;
  /** Capped, so that everything seen long ago is as good as new. */
  outfitsSince: number;
  /** By two steps, such as a balanced idea in a surprise set. */
  isMuchMilder: boolean;
}

/**
 * Up to `count` ideas that this wardrobe and the weather allow, none bolder than asked. Those that the person has not
 * seen for longest come first. The AI does not look for ideas by itself: asked to wear a piece in another way, it did so
 * in none of 134 outfits.
 */
export function pickWaysToWear(occasion: Occasion, count: number): WayToWear[] {
  const howFarBelow = ({ boldness }: Idea) => FROM_MILD_TO_BOLD.indexOf(occasion.boldness) - FROM_MILD_TO_BOLD.indexOf(boldness);
  const possible = findIdeas(occasion).flatMap(idea => {
    const pieces = howFarBelow(idea) >= 0 ? findPieces(idea, occasion) : [];
    return pieces.length > 0 ? [{ idea, pieces }] : [];
  });
  const choices = possible.map(({ idea, pieces }): Choice => {
    const sightings = findSightings(idea, occasion);
    const isFamiliar = sightings.length >= TIMES_UNTIL_FAMILIAR;
    return {
      isMuchMilder: howFarBelow(idea) > 1,
      outfitsSince: Math.min(sightings[0] ?? Infinity, OUTFITS_BEFORE_AN_IDEA_IS_FRESH),
      way: {
        name: idea.name,
        how: idea.how,
        pieces: pieces.slice(0, PIECES_NAMED),
        isCombination: !isOtherWay(idea),
        isBoldEnough: occasion.boldness === 'balanced' || (howFarBelow(idea) === 0 && !isFamiliar),
      },
    };
  });
  const ranked = shuffle(choices)
    .toSorted((a, b) => b.outfitsSince - a.outfitsSince || Number(b.way.isBoldEnough) - Number(a.way.isBoldEnough))
    .filter(({ way: { name } }, index, all) => all.findIndex(({ way }) => way.name === name) === index);
  // Shuffled, because the last ones are only spares
  return shuffle(mixLevels(ranked, count))
    .toSorted((a, b) => b.outfitsSince - a.outfitsSince)
    .map(({ way }) => way);
}

/** Mostly ideas as bold as asked, with some milder ones. */
function mixLevels(ranked: Choice[], count: number): Choice[] {
  const isRested = ({ outfitsSince }: Choice) => outfitsSince >= OUTFITS_BEFORE_AN_IDEA_RETURNS;
  const boldEnough = ranked.filter(({ way }) => way.isBoldEnough);
  const muchMilder = ranked.filter(({ isMuchMilder }) => isMuchMilder);
  const milder = ranked.filter(choice => !choice.way.isBoldEnough && muchMilder.indexOf(choice) < Math.floor(count / 2));
  const milderWanted = Math.max(
    Math.round(count * SHARE_MILDER),
    // In the cold there are few bold ideas, and a mild one that they have not seen beats the same bold one again
    Math.min(count - boldEnough.filter(isRested).length, milder.filter(isRested).length)
  );
  const mixed = [...boldEnough.slice(0, count - milderWanted), ...milder.slice(0, milderWanted)];
  return [...mixed, ...ranked.filter(choice => !mixed.includes(choice))].slice(0, count);
}

/** The other ways to wear a piece that suit the weather and that they saw lately, whichever piece it was. */
export function nameWaysSeenLately(occasion: Occasion): string[] {
  const seenLately = findIdeas(occasion).filter(
    idea => isOtherWay(idea) && findSightings(idea, occasion).some(outfitsSince => outfitsSince < OUTFITS_BEFORE_AN_IDEA_IS_FRESH)
  );
  return [...new Set(seenLately.map(({ name }) => name))];
}

/** What to do with each piece, followed by the steps when it is an idea that needs them. */
export function explainWorn(pieces: Array<{ how: string; item: WardrobeItem }>): string[] {
  const all = pieces.map(({ how, item }) => OTHER_WAYS.find(way => way.seenAs.test(how) && way.suits(item))?.steps);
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
    return idea.goesWith && others.length === 0 ? [] : [{ item, goesWith: shuffle(others).slice(0, PIECES_NAMED) }];
  });
  return shuffle(pieces).toSorted((a, b) => Number(wornLately.includes(a.item.id)) - Number(wornLately.includes(b.item.id)));
}

/** The pieces among these clothes that could show the idea. Empty when there are too few. */
function matchPieces({ suits, goesWith, piecesNeeded = 1 }: Idea, clothes: WardrobeItem[]): PieceToWear[] {
  const pieces = clothes
    .filter(suits)
    .map(item => ({ item, goesWith: goesWith ? clothes.filter(other => other !== item && goesWith(other, item)) : [] }))
    .filter(({ goesWith: others }) => !goesWith || others.length > 0);
  return pieces.length >= piecesNeeded ? pieces : [];
}

const shuffle = <T>(choices: T[]): T[] =>
  choices
    .map(choice => ({ choice, order: Math.random() }))
    .toSorted((a, b) => a.order - b.order)
    .map(({ choice }) => choice);
