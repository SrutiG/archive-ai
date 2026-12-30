/** The same values in a random order. */
export const shuffled = <T>(values: T[]): T[] =>
  values
    .map(value => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
