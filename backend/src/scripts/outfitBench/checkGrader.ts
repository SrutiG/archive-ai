/** Measures how often the grader agrees with what the user already said. See README.md. */
import * as db from '../../database';
import type { OutfitComparison, OutfitFeedback } from '../../domain';
import { gradeOutfit, type Taste } from './grader';
import { mapInParallel } from './mapInParallel';
import { BENCH_USER, loadSnapshot } from './snapshot';

type GradeIds = (ids: string[], prompt: string | undefined, feedback: OutfitFeedback[]) => Promise<number>;

async function main() {
  const [folder] = process.argv.slice(2);
  if (!folder) {
    throw new Error('Give a snapshot folder');
  }
  await loadSnapshot(folder);
  const itemById = new Map((await db.getItemsByUser(BENCH_USER)).map(item => [item.id, item]));
  const stylePreferences = (await db.getProfile(BENCH_USER))?.stylePreferences;
  const grade: GradeIds = async (ids, prompt, feedback) => {
    const taste: Taste = { stylePreferences, feedback };
    return (await gradeOutfit(taste, prompt, ids.flatMap(id => itemById.get(id) ?? []))).chance;
  };

  const feedback = await db.getFeedback(BENCH_USER);
  console.log(await checkRatings(feedback, grade));
  console.log(await checkChoices(await db.getOutfitComparisons(BENCH_USER), feedback, grade));
  await db.closeDatabase();
}

/** Grades each rated outfit without showing the grader what the user said about it. */
async function checkRatings(feedback: OutfitFeedback[], grade: GradeIds): Promise<string> {
  const toKey = (ids: string[]) => [...ids].sort().join();
  const graded = await mapInParallel(feedback, async ({ type, itemIds, prompt }) => ({
    type,
    chance: await grade(itemIds, prompt, feedback.filter(other => toKey(other.itemIds) !== toKey(itemIds))),
  }));
  const liked = graded.filter(({ type }) => type === 'like');
  const disliked = graded.filter(({ type }) => type === 'dislike');
  const wins = liked.flatMap(like =>
    disliked.map(dislike => (like.chance === dislike.chance ? 0.5 : Number(like.chance > dislike.chance)))
  );
  const share = wins.reduce((sum, win) => sum + win, 0) / wins.length;
  return (
    `Ratings: a liked outfit gets a higher grade than a disliked one ${(share * 100).toFixed(0)}% of the time ` +
    `(guessing is 50%). ${liked.length} liked, ${disliked.length} disliked.`
  );
}

async function checkChoices(comparisons: OutfitComparison[], feedback: OutfitFeedback[], grade: GradeIds): Promise<string> {
  const decided = comparisons.filter(({ choice, leftOutfits, rightOutfits }) =>
    (choice === 'left' || choice === 'right') && leftOutfits.length > 0 && rightOutfits.length > 0
  );
  const agreements = await mapInParallel(decided, async ({ choice, prompt, leftOutfits, rightOutfits }) => {
    const averageGrade = async (outfits: string[][]) => {
      const grades = await Promise.all(outfits.map(ids => grade(ids, prompt, feedback)));
      return grades.reduce((sum, chance) => sum + chance, 0) / grades.length;
    };
    const [left, right] = await Promise.all([averageGrade(leftOutfits), averageGrade(rightOutfits)]);
    return choice === 'left' ? left > right : right > left;
  });
  return `Comparison page: agrees with ${agreements.filter(Boolean).length} of ${agreements.length} choices.`;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
