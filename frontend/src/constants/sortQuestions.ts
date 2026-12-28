/** Details that several pieces can be sorted by at once, with two picks. What is left gets the middle value. */
export const SORT_QUESTIONS = {
  warmth: {
    first: { question: 'Which would you wear in the snow?', value: 'warm' },
    second: { question: 'And which are for hot days?', value: 'lightweight' },
    rest: 'medium',
    restHint: undefined,
  },
  comfort: {
    first: { question: 'Which are comfortable all day?', value: 'all-day' },
    second: { question: 'And which only for a few minutes?', value: 'few-minutes' },
    rest: 'few-hours',
    restHint: 'The rest are fine for a few hours.',
  },
} as const;

export type SortField = keyof typeof SORT_QUESTIONS;
