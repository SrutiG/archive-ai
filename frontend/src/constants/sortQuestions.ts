import type { WardrobeItem } from '../App';
import { toWeatherChange } from '../utils/wornInWeather';

export type SortField = 'layering' | 'warmth' | 'comfort';

type ItemChange = Partial<WardrobeItem>;

interface SortPicks {
  first: { question: string; change: ItemChange };
  second: { question: string; change: ItemChange };
  both?: ItemChange;
  rest: ItemChange;
  hint?: string;
  secondHint?: string;
}

/**
 * Details that several pieces can be sorted by at once, with two picks. What is left gets the change in `rest`.
 * The second pick leaves out what was picked first, unless a piece can be both.
 */
export const SORT_QUESTIONS: Record<SortField, SortPicks> = {
  layering: {
    first: { question: 'Which would you wear over another top?', change: { layering: 'over' } },
    second: { question: 'And which under another top?', change: { layering: 'under' } },
    both: { layering: 'both' },
    rest: { layering: 'alone' },
    hint: 'Like an open cardigan over a tee. Coats and jackets do not count, because they can go over anything.',
    secondHint: 'Coats and jackets can still go over all of these. You can pick the same one again.',
  },
  warmth: {
    first: { question: 'Which would you wear in the snow?', change: { warmth: 'warm' } },
    second: { question: 'And which are for hot days?', change: { warmth: 'lightweight' } },
    // Worn in the snow and on hot days, so on all days between
    both: toWeatherChange(['hot', 'mild', 'cold']),
    rest: { warmth: 'medium' },
    secondHint: 'You can pick the same one again.',
  },
  comfort: {
    first: { question: 'Which are comfortable all day?', change: { comfort: 'all-day' } },
    second: { question: 'And which only for a few minutes?', change: { comfort: 'few-minutes' } },
    rest: { comfort: 'few-hours' },
    secondHint: 'The rest are fine for a few hours.',
  },
};
