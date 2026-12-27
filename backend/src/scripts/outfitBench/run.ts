/** Runs outfit strategies on past requests and grades the outfits. See README.md. */
import fs from 'fs';
import path from 'path';
import { tokensUsed } from '../../aiClient';
import { TEXT_MODEL_PRICES } from '../../aiConfig';
import * as db from '../../database';
import type { OutfitStrategy, WardrobeItem } from '../../domain';
import { answerPastRequest, findPastRequests } from '../../services/outfitComparison';
import { OUTFIT_GENERATORS } from '../../services/outfitGenerators';
import { findProblems } from './checks';
import { gradeOutfit, type Taste } from './grader';
import { mapInParallel } from './mapInParallel';
import { type BenchAnswer, type BenchRun, writeReport } from './report';
import { BENCH_USER, loadSnapshot } from './snapshot';

async function runStrategy(strategy: OutfitStrategy): Promise<BenchRun> {
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const itemById = new Map(wardrobe.map(item => [item.id, item]));
  const findItems = (ids: string[]) => ids.flatMap(id => itemById.get(id) ?? []);
  const feedback = await db.getFeedback(BENCH_USER);
  const taste: Taste = {
    stylePreferences: (await db.getProfile(BENCH_USER))?.stylePreferences,
    feedback,
    comparisons: await db.getOutfitComparisons(BENCH_USER),
  };
  const disliked = feedback.filter(entry => entry.type === 'dislike').map(entry => findItems(entry.itemIds));

  const spentBefore = dollarsSpent();
  const made = await mapInParallel(await findPastRequests(BENCH_USER), async prompt => {
    const startedAt = Date.now();
    const { outfits, failure } = await makeOutfits(strategy, wardrobe, prompt);
    return { prompt, seconds: (Date.now() - startedAt) / 1000, failure, outfits: outfits.map(findItems) };
  });
  const dollars = dollarsSpent() - spentBefore;

  const answers = await mapInParallel(made, async ({ outfits, ...answer }): Promise<BenchAnswer> => {
    const problems = findProblems(outfits, disliked);
    const grades = await Promise.all(
      outfits.map(items => gradeOutfit(taste, { prompt: answer.prompt, items }, wardrobe))
    );
    return {
      ...answer,
      outfits: outfits.map((outfit, index) => ({
        titles: outfit.map(item => item.title),
        problems: problems[index],
        graderProblems: grades[index].problems,
        chance: grades[index].chance,
      })),
    };
  });
  return { strategy, ranAt: new Date().toISOString(), model: OUTFIT_GENERATORS[strategy].model, dollars, answers };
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

const dollarsSpent = (): number =>
  Object.entries(tokensUsed).reduce((total, [model, { prompt, completion }]) => {
    const price = TEXT_MODEL_PRICES[model];
    return total + (prompt * price.prompt + completion * price.completion) / 1_000_000;
  }, 0);

const isStrategy = (word: string): word is OutfitStrategy => word in OUTFIT_GENERATORS;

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
  const runFolder = path.join(folder, 'runs', new Date().toISOString().replace(/:/g, '-').slice(0, 19));
  fs.mkdirSync(runFolder, { recursive: true });
  fs.writeFileSync(path.join(runFolder, 'runs.json'), JSON.stringify(runs, null, 2));
  fs.writeFileSync(path.join(runFolder, 'report.md'), writeReport(runs));
  console.log(`Wrote ${runFolder}/report.md. Spent $${dollarsSpent().toFixed(2)}, with grading.`);
  await db.closeDatabase();
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
