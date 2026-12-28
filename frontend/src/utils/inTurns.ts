/** Runs the task for every entry, a few at a time, so that thirty photos do not all upload at once. */
export async function inTurns<T>(entries: T[], task: (entry: T) => Promise<void>, atOnce = 3): Promise<void> {
  const waiting = [...entries];
  const work = async () => {
    for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) {
      await task(next);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, work));
}
