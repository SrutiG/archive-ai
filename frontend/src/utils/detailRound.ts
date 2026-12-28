import type { WardrobeItem } from '../App';
import { SORT_QUESTIONS, type SortField } from '../constants/sortQuestions';
import { checkMissingFields, type MissingField } from './checkMissingFields';

/** Short enough to finish while waiting for a coffee. */
const QUESTIONS_PER_ROUND = 3;
/** Fewer than this are quicker to answer one by one. */
const MIN_FOR_GRID = 4;
const MAX_IN_GRID = 9;

interface SortRoundQuestion {
  key: string;
  kind: 'sort';
  itemIds: string[];
  field: SortField;
}

export type RoundQuestion =
  | SortRoundQuestion
  | { key: string; kind: 'detail'; itemId: string; field: MissingField }
  | { key: string; kind: 'discomfort'; itemId: string };

const SORT_FIELDS = Object.keys(SORT_QUESTIONS) as SortField[];

/**
 * Picks the next few questions. The pieces the user wears most come first, and then those that need the
 * fewest answers, so that a round finishes some.
 */
export function planRound(items: WardrobeItem[], wornCounts: Map<string, number>, skippedKeys: string[]): RoundQuestion[] {
  const timesWorn = (item: WardrobeItem) => wornCounts.get(item.id) ?? 0;
  const incomplete = checkMissingFields(items).sort(
    (a, b) => timesWorn(b.item) - timesWorn(a.item) || a.missingFields.length - b.missingFields.length
  );

  const sorts = SORT_FIELDS.flatMap((field): SortRoundQuestion[] => {
    const lacking = incomplete.filter(({ missingFields }) => missingFields.includes(field)).map(({ item }) => item.id);
    const itemIds = lacking.slice(0, MAX_IN_GRID);
    const key = `${field} ${itemIds.join(' ')}`;
    return lacking.length >= MIN_FOR_GRID && !skippedKeys.includes(key) ? [{ key, kind: 'sort', itemIds, field }] : [];
  });
  const sortedFields: MissingField[] = sorts.map(({ field }) => field);

  const details = incomplete.flatMap(({ item, missingFields }) =>
    missingFields
      .filter(field => !sortedFields.includes(field))
      .map((field): RoundQuestion => ({ key: `${field} ${item.id}`, kind: 'detail', itemId: item.id, field }))
  );
  return [...sorts, ...details.filter(({ key }) => !skippedKeys.includes(key))].slice(0, QUESTIONS_PER_ROUND);
}

/** Asks what is wrong with each piece that this round found to be uncomfortable, right after the user said so. */
export function addDiscomfortQuestions(questions: RoundQuestion[], items: WardrobeItem[]): RoundQuestion[] {
  return questions.flatMap(question => {
    if (question.kind === 'discomfort' || question.field !== 'comfort') return [question];
    const askedIds = question.kind === 'sort' ? question.itemIds : [question.itemId];
    const uncomfortable = items.filter(({ id, comfort }) => askedIds.includes(id) && comfort === 'few-minutes');
    return [
      question,
      ...uncomfortable.map(({ id }): RoundQuestion => ({ key: `discomfort ${id}`, kind: 'discomfort', itemId: id })),
    ];
  });
}
