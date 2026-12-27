/** Measures how often the grader agrees with what the user already said. See README.md. */
import * as db from '../../database';
import type { WardrobeItem } from '../../domain';
import { gradeOutfit, gradeSideBySide, type Taste } from './grader';
import { mapInParallel } from './mapInParallel';
import { BENCH_USER, findItems, loadSnapshot, loadTaste } from './snapshot';

async function main() {
  const [folder] = process.argv.slice(2);
  if (!folder) {
    throw new Error('Give a snapshot folder');
  }
  await loadSnapshot(folder);
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const taste = await loadTaste();
  console.log(await checkRatings(taste, wardrobe));
  console.log(await checkChoices(taste, wardrobe));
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

async function checkRatings(taste: Taste, wardrobe: WardrobeItem[]): Promise<string> {
  const graded = await mapInParallel(taste.feedback, async ({ type, itemIds, prompt }) => {
    const known = hideAnswers(taste, [itemIds]);
    const { chance } = await gradeOutfit(known, { prompt, items: findItems(itemIds, wardrobe) }, wardrobe);
    return { type, chance };
  });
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

/** Leaves out ties, and choices between whole sets, which do not say which outfit was the good one. */
async function checkChoices(taste: Taste, wardrobe: WardrobeItem[]): Promise<string> {
  const decided = taste.comparisons.filter(({ choice, leftOutfits, rightOutfits }) =>
    (choice === 'left' || choice === 'right') && leftOutfits.length === 1 && rightOutfits.length === 1
  );
  const agreements = await mapInParallel(decided, async ({ choice, prompt, leftOutfits: [leftIds], rightOutfits: [rightIds] }) => {
    const [left, right] = await gradeSideBySide(
      hideAnswers(taste, [leftIds, rightIds]),
      { prompt, pair: [findItems(leftIds, wardrobe), findItems(rightIds, wardrobe)] },
      wardrobe
    );
    return choice === 'left' ? left.chance > right.chance : right.chance > left.chance;
  });
  return `Choices: agrees with ${agreements.filter(Boolean).length} of ${agreements.length} choices (guessing is half).`;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
