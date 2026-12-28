/**
 * Details that several pieces can be sorted by at once, with two picks. What is left gets the value of `rest`.
 * The second pick leaves out what was picked first, unless a piece can be both.
 */
export const SORT_QUESTIONS = {
  layering: {
    first: { question: 'Which would you wear over another piece?', value: 'over' },
    second: { question: 'And which under another piece?', value: 'under' },
    both: 'both',
    rest: 'alone',
    hint: 'Like an open cardigan over a tee. Coats do not count.',
    secondHint: 'You can pick the same one again.',
  },
  warmth: {
    first: { question: 'Which would you wear in the snow?', value: 'warm' },
    second: { question: 'And which are for hot days?', value: 'lightweight' },
    both: undefined,
    rest: 'medium',
    hint: undefined,
    secondHint: undefined,
  },
  comfort: {
    first: { question: 'Which are comfortable all day?', value: 'all-day' },
    second: { question: 'And which only for a few minutes?', value: 'few-minutes' },
    both: undefined,
    rest: 'few-hours',
    hint: undefined,
    secondHint: 'The rest are fine for a few hours.',
  },
} as const;

export type SortField = keyof typeof SORT_QUESTIONS;
