import type { OutfitFeedback } from '../../domain';

/** Plans that ask for much the same clothes, whatever word the person uses for them. */
const KINDS_OF_PLAN: RegExp[] = [
  /\b(club(bing)?|danc(e|ing)|part(y|ies)|concert|bar|new year'?s)\b/i,
  /\b(family|relatives?|in-laws|parents?|mom|dad|grandparents?)\b/i,
  /\b(work|office|client|interview|conference)\b/i,
  /\b(date|dinner|restaurant|sushi|omakase|cocktails?)\b/i,
  /\b(lunch|brunch)\b/i,
  /\b(picnic|park|outdoors?|barbecue|bbq|fair|festival|garden)\b/i,
  /\b(errands?|grocery|groceries|shopping|walk(ing)?|sightseeing|travel(ing)?|cafe)\b/i,
  /\b(gallery|museum|opening|exhibition|theater)\b/i,
];
/** Says how daring to be, and not what the plan is. */
const ADVENTUROUS = /\b(unique|unusual|unexpected|unconventional|unconvential|eclectic|surprise me|outside the box|(never|haven't) (thought|worn))\b|Boldness: (bold|surprise)/i;
const MAX_PLAN_NOTES = 10;
/** In °F. The same clothes suit both. */
const SIMILAR_WEATHER = 8;

export interface SortedFeedback {
  /** Given for a plan like this one, the most alike first. */
  forSimilarPlans: OutfitFeedback[];
  /** About clothes, so they hold for any plan. */
  aboutClothes: OutfitFeedback[];
}

/** Leaves out a note that is only about another kind of plan. A note about a piece is never left out. */
export function sortFeedback(feedback: OutfitFeedback[], prompt = ''): SortedFeedback {
  const withNote = feedback.filter(entry => entry.feedback);
  const forSimilarPlans = withNote
    .map(entry => ({ entry, likeness: compare(entry.prompt ?? '', prompt) }))
    .filter(({ likeness }) => likeness > 0)
    .toSorted((a, b) => b.likeness - a.likeness)
    .slice(0, MAX_PLAN_NOTES)
    .map(({ entry }) => entry);
  return {
    forSimilarPlans,
    aboutClothes: withNote.filter(entry => !forSimilarPlans.includes(entry) && (!entry.prompt || namesAPiece(entry))),
  };
}

/** 0 when the plans are of different kinds. Similar weather and dressiness only decide between plans of the same kind. */
function compare(earlier: string, now: string): number {
  const [one, other] = [earlier, now].map(withoutExplanations);
  const kindsShared = KINDS_OF_PLAN.filter(kind => kind.test(one) && kind.test(other)).length;
  const areAdventurous = ADVENTUROUS.test(one) && ADVENTUROUS.test(other);
  if (kindsShared === 0 && !areAdventurous) return 0;
  const [degrees, otherDegrees] = [one, other].map(readFahrenheit);
  const hasSimilarWeather = degrees !== undefined && otherDegrees !== undefined && Math.abs(degrees - otherDegrees) <= SIMILAR_WEATHER;
  const formality = readFormality(one);
  const isAsDressy = formality !== undefined && formality === readFormality(other);
  return 2 * kindsShared + Number(areAdventurous) + Number(hasSimilarWeather) + Number(isAsDressy);
}

/** The outfit form explains its answers in brackets, such as "like for dinner out", which is not the plan. */
const withoutExplanations = (prompt: string): string => prompt.replace(/\([^)]*\)/g, '');

const readFormality = (prompt: string): string | undefined => /Formality: ([a-z ]+)/i.exec(prompt)?.[1].trim().toLowerCase();

/** From the form or in the person's own words, such as "70 degrees". */
function readFahrenheit(prompt: string): number | undefined {
  const [, degrees, unit] = /(-?\d+)\s*(?:°|degrees?)?\s*([FC])?\b/i.exec(prompt) ?? [];
  if (!degrees) return undefined;
  return unit?.toUpperCase() === 'C' ? (Number(degrees) * 9) / 5 + 32 : Number(degrees);
}

const PIECE_WORDS =
  /\b(shirt|button[- ]up|tee|tank|corset|bodysuit|turtleneck|sweater|cardigan|sweatshirt|hoodie|jacket|blazer|trench|coat|puffer|trousers|pants|jeans|joggers|leggings|overalls|skirt|shorts|tights|shoes?|boots?|heels|platforms?|sneakers|sandals|birkenstocks|blundstones|chelseas?|tabis|jordans?|belt|scarf|cuff|necklace|bag)s?\b/i;

/** In general words, or in words from its title. */
function namesAPiece({ feedback = '', itemTitles }: OutfitFeedback): boolean {
  if (PIECE_WORDS.test(feedback)) return true;
  const note = feedback.toLowerCase();
  return itemTitles.some(title => title.toLowerCase().split(/[^a-z0-9]+/).some(word => word.length > 4 && note.includes(word)));
}
