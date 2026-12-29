/** Runs outfit strategies on past requests and grades the outfits. See README.md. */
import fs from 'fs';
import path from 'path';
import * as db from '../../database';
import type { OutfitStrategy, WardrobeItem } from '../../domain';
import { answerPastRequest, findPastRequests } from '../../services/outfitComparison';
import { isStrategy, OUTFIT_GENERATORS } from '../../services/outfitGenerators';
import { findProblems } from './checks';
import { dollarsSpent } from './dollarsSpent';
import { gradeOutfit, gradeSideBySide } from './grader';
import { mapInParallel } from './mapInParallel';
import { type BenchAnswer, type BenchRun, writeReport } from './report';
import { BENCH_USER, findDisliked, findItems, loadSnapshot, loadTaste } from './snapshot';

async function runStrategy(strategy: OutfitStrategy): Promise<BenchRun> {
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const taste = await loadTaste();
  const styleRules = await db.getStyleRules(BENCH_USER);
  const disliked = findDisliked(taste.feedback, wardrobe);

  const spentBefore = dollarsSpent();
  const made = await mapInParallel(await findPastRequests(BENCH_USER), async prompt => {
    const startedAt = Date.now();
    const { outfits, failure } = await makeOutfits(strategy, wardrobe, prompt);
    return { prompt, seconds: (Date.now() - startedAt) / 1000, failure, outfits };
  });
  const dollars = dollarsSpent() - spentBefore;

  const answers = await mapInParallel(made, async ({ outfits, ...answer }): Promise<BenchAnswer> => {
    const problems = findProblems(outfits, { wardrobe, selectedItems: [], styleRules, disliked });
    const grades = await Promise.all(
      outfits.map(({ items }) => gradeOutfit(taste, { prompt: answer.prompt, items }, wardrobe))
    );
    return {
      ...answer,
      outfits: outfits.map(({ items }, index) => ({
        itemIds: items.map(item => item.id),
        titles: items.map(item => item.title),
        problems: problems[index],
        graderProblems: grades[index].problems,
        chance: grades[index].chance,
      })),
    };
  });
  return { strategy, ranAt: new Date().toISOString(), model: OUTFIT_GENERATORS[strategy].model, dollars, answers };
}

/** Has the grader judge each outfit next to the baseline's outfit for the same request. */
async function judgeAgainst(baseline: BenchRun, run: BenchRun): Promise<BenchRun> {
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const taste = await loadTaste();
  const answers = await mapInParallel(run.answers, async answer => {
    const rivals = baseline.answers.find(({ prompt }) => prompt === answer.prompt)?.outfits ?? [];
    const leads = await Promise.all(answer.outfits.slice(0, rivals.length).map(async (outfit, index) => {
      const ours = findItems(outfit.itemIds, wardrobe);
      const theirs = findItems(rivals[index].itemIds, wardrobe);
      // Takes turns going first, so that a habit of preferring the first outfit cancels out.
      const isFirst = index % 2 === 0;
      const pair: [WardrobeItem[], WardrobeItem[]] = isFirst ? [ours, theirs] : [theirs, ours];
      const [first, second] = await gradeSideBySide(taste, { prompt: answer.prompt, pair }, wardrobe);
      return isFirst ? first.chance - second.chance : second.chance - first.chance;
    }));
    return { ...answer, leads };
  });
  return { ...run, answers };
}

/** A failure is a finding about the strategy, so it goes in the report instead of stopping the run. */
async function makeOutfits(strategy: OutfitStrategy, wardrobe: WardrobeItem[], prompt: string) {
  try {
    const outfits = await answerPastRequest(strategy, { userId: BENCH_USER, wardrobe, prompt });
    return { outfits };
  } catch (error) {
    return { outfits: [], failure: error instanceof Error ? error.message : String(error) };
  }
}

async function main() {
  const [folder, ...words] = process.argv.slice(2);
  const strategies = words.filter(isStrategy);
  if (!folder || strategies.length === 0 || strategies.length < words.length) {
    throw new Error(`Give a snapshot folder and one or more of: ${Object.keys(OUTFIT_GENERATORS).join(', ')}`);
  }
  await loadSnapshot(folder);

  const runs: BenchRun[] = [];
  for (const strategy of strategies) {
    runs.push(await runStrategy(strategy));
  }
  const [baseline, ...others] = runs;
  const judged = [baseline];
  for (const run of others) {
    judged.push(await judgeAgainst(baseline, run));
  }
  const runFolder = path.join(folder, 'runs', new Date().toISOString().replace(/:/g, '-').slice(0, 19));
  fs.mkdirSync(runFolder, { recursive: true });
  fs.writeFileSync(path.join(runFolder, 'runs.json'), JSON.stringify(judged, null, 2));
  fs.writeFileSync(path.join(runFolder, 'report.md'), writeReport(judged));
  console.log(`Wrote ${runFolder}/report.md. Spent $${dollarsSpent().toFixed(2)}, with grading.`);
  await db.closeDatabase();
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
