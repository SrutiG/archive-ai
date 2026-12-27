/** Measures how often the grader agrees with what the user already said. See README.md. */
import * as db from '../../database';
import type { OutfitComparison } from '../../domain';
import { gradeOutfit, type Taste } from './grader';
import { mapInParallel } from './mapInParallel';
import { BENCH_USER, loadSnapshot } from './snapshot';

type GradeIds = (ids: string[], prompt: string | undefined, taste: Taste) => Promise<number>;

async function main() {
  const [folder] = process.argv.slice(2);
  if (!folder) {
    throw new Error('Give a snapshot folder');
  }
  await loadSnapshot(folder);
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const itemById = new Map(wardrobe.map(item => [item.id, item]));
  const grade: GradeIds = async (ids, prompt, taste) => {
    const items = ids.flatMap(id => itemById.get(id) ?? []);
    return (await gradeOutfit(taste, { prompt, items }, wardrobe)).chance;
  };

  const taste: Taste = {
    stylePreferences: (await db.getProfile(BENCH_USER))?.stylePreferences,
    feedback: await db.getFeedback(BENCH_USER),
    comparisons: await db.getOutfitComparisons(BENCH_USER),
  };
  const withoutComparisons: Taste = { ...taste, comparisons: [] };
  console.log(`Without the comparison page. ${await checkRatings(withoutComparisons, grade)}`);
  console.log(`With the comparison page. ${await checkRatings(taste, grade)}`);
  console.log(`Without the comparison page. ${await checkChoices(taste.comparisons, withoutComparisons, grade)}`);
  console.log(`With the comparison page. ${await checkChoices(taste.comparisons, taste, grade)}`);
  await db.closeDatabase();
}

const toKey = (ids: string[]): string => [...ids].sort().join();

/** What the grader may know when it grades these outfits: nothing that the user said about them. */
function hideAnswers({ feedback, comparisons, ...taste }: Taste, outfits: string[][]): Taste {
  const hidden = new Set(outfits.map(toKey));
  const isHidden = (ids: string[]) => hidden.has(toKey(ids));
  return {
    ...taste,
    feedback: feedback.filter(entry => !isHidden(entry.itemIds)),
    comparisons: comparisons.filter(({ leftOutfits, rightOutfits }) => ![...leftOutfits, ...rightOutfits].some(isHidden)),
  };
}

async function checkRatings(taste: Taste, grade: GradeIds): Promise<string> {
  const graded = await mapInParallel(taste.feedback, async ({ type, itemIds, prompt }) => ({
    type,
    chance: await grade(itemIds, prompt, hideAnswers(taste, [itemIds])),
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

async function checkChoices(comparisons: OutfitComparison[], taste: Taste, grade: GradeIds): Promise<string> {
  const decided = comparisons.filter(({ choice, leftOutfits, rightOutfits }) =>
    (choice === 'left' || choice === 'right') && leftOutfits.length > 0 && rightOutfits.length > 0
  );
  const agreements = await mapInParallel(decided, async ({ choice, prompt, leftOutfits, rightOutfits }) => {
    const known = hideAnswers(taste, [...leftOutfits, ...rightOutfits]);
    const averageGrade = async (outfits: string[][]) => {
      const grades = await Promise.all(outfits.map(ids => grade(ids, prompt, known)));
      return grades.reduce((sum, chance) => sum + chance, 0) / grades.length;
    };
    const [left, right] = await Promise.all([averageGrade(leftOutfits), averageGrade(rightOutfits)]);
    return choice === 'left' ? left > right : right > left;
  });
  return `Choices: agrees with ${agreements.filter(Boolean).length} of ${agreements.length} choices.`;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
