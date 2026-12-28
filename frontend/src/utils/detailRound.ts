import type { WardrobeItem } from '../App';
import { checkMissingFields, type MissingField } from './checkMissingFields';

/** Short enough to finish while waiting for a coffee. */
const QUESTIONS_PER_ROUND = 3;
/** Fewer than this are quicker to answer one by one. */
const MIN_FOR_GRID = 4;
const MAX_IN_GRID = 9;

export type RoundQuestion =
  | { key: string; kind: 'warmth'; itemIds: string[] }
  | { key: string; kind: 'detail'; itemId: string; field: MissingField };

/**
 * Picks the next few questions. The pieces the user wears most come first, and then those that need the
 * fewest answers, so that a round finishes some.
 */
export function planRound(items: WardrobeItem[], wornCounts: Map<string, number>, skippedKeys: string[]): RoundQuestion[] {
  const timesWorn = (item: WardrobeItem) => wornCounts.get(item.id) ?? 0;
  const incomplete = checkMissingFields(items).sort(
    (a, b) => timesWorn(b.item) - timesWorn(a.item) || a.missingFields.length - b.missingFields.length
  );

  const lackWarmth = incomplete.filter(({ missingFields }) => missingFields.includes('warmth')).map(({ item }) => item.id);
  const gridIds = lackWarmth.slice(0, MAX_IN_GRID);
  const grid: RoundQuestion = { key: `warmth ${gridIds.join(' ')}`, kind: 'warmth', itemIds: gridIds };
  const useGrid = lackWarmth.length >= MIN_FOR_GRID && !skippedKeys.includes(grid.key);

  const details = incomplete.flatMap(({ item, missingFields }) =>
    missingFields
      .filter(field => !(useGrid && field === 'warmth'))
      .map((field): RoundQuestion => ({ key: `${field} ${item.id}`, kind: 'detail', itemId: item.id, field }))
  );
  return [...(useGrid ? [grid] : []), ...details.filter(({ key }) => !skippedKeys.includes(key))].slice(0, QUESTIONS_PER_ROUND);
}
