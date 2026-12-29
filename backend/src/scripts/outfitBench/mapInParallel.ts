const AT_ONCE = 6;

/** Runs `work` on every entry, a few at a time to stay under the AI provider's rate limit. */
export async function mapInParallel<Entry, Answer>(
  entries: Entry[],
  work: (entry: Entry, index: number) => Promise<Answer>
): Promise<Answer[]> {
  const answers: Answer[] = [];
  let next = 0;
  const worker = async () => {
    while (next < entries.length) {
      const index = next++;
      answers[index] = await work(entries[index], index);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return answers;
}
