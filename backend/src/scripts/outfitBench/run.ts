/** Runs versions of the outfit generator on past requests and grades the outfits. See README.md. */
import fs from 'fs';
import path from 'path';
import { tokensUsed } from '../../aiClient';
import { AI_FEATURES, TEXT_MODEL_PRICES } from '../../aiConfig';
import * as db from '../../database';
import type { GeneratorVersion, WardrobeItem } from '../../domain';
import { findPastRequests } from '../../services/outfitComparison';
import { OUTFIT_VERSIONS } from '../../services/outfitVersions';
import { findProblems } from './checks';
import { gradeOutfit, type Taste } from './grader';
import { mapInParallel } from './mapInParallel';
import { type BenchAnswer, type BenchRun, writeReport } from './report';
import { BENCH_USER, loadSnapshot } from './snapshot';

const MODELS: Record<GeneratorVersion, string> = {
  original: AI_FEATURES.outfitGeneration.model,
  stylist: AI_FEATURES.outfitStylist.model,
  strongStylist: AI_FEATURES.strongOutfitStylist.model,
};

async function runVersion(version: GeneratorVersion): Promise<BenchRun> {
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const itemById = new Map(wardrobe.map(item => [item.id, item]));
  const findItems = (ids: string[]) => ids.flatMap(id => itemById.get(id) ?? []);
  const feedback = await db.getFeedback(BENCH_USER);
  const taste: Taste = { stylePreferences: (await db.getProfile(BENCH_USER))?.stylePreferences, feedback };
  const disliked = feedback.filter(entry => entry.type === 'dislike').map(entry => findItems(entry.itemIds));

  const spentBefore = dollarsSpent();
  const made = await mapInParallel(await findPastRequests(BENCH_USER), async prompt => {
    const startedAt = Date.now();
    const { outfits, failure } = await makeOutfits(version, wardrobe, prompt);
    return { prompt, seconds: (Date.now() - startedAt) / 1000, failure, outfits: outfits.map(findItems) };
  });
  const dollars = dollarsSpent() - spentBefore;

  const answers = await mapInParallel(made, async ({ outfits, ...answer }): Promise<BenchAnswer> => {
    const problems = findProblems(outfits, disliked);
    const grades = await Promise.all(outfits.map(outfit => gradeOutfit(taste, answer.prompt, outfit)));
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
  return { version, ranAt: new Date().toISOString(), model: MODELS[version], dollars, answers };
}

/** A failure is a finding about the version, so it goes in the report instead of stopping the run. */
async function makeOutfits(version: GeneratorVersion, wardrobe: WardrobeItem[], prompt: string) {
  try {
    const outfits = await OUTFIT_VERSIONS[version](BENCH_USER, wardrobe, prompt);
    return { outfits, failure: outfits.length > 0 ? undefined : 'It turned the request down.' };
  } catch (error) {
    return { outfits: [], failure: error instanceof Error ? error.message : String(error) };
  }
}

const dollarsSpent = (): number =>
  Object.entries(tokensUsed).reduce((total, [model, { prompt, completion }]) => {
    const price = TEXT_MODEL_PRICES[model];
    return total + (prompt * price.prompt + completion * price.completion) / 1_000_000;
  }, 0);

const isVersion = (name: string): name is GeneratorVersion => name in OUTFIT_VERSIONS;

async function main() {
  const [folder, ...names] = process.argv.slice(2);
  const versions = names.filter(isVersion);
  if (!folder || versions.length === 0 || versions.length < names.length) {
    throw new Error(`Give a snapshot folder and one or more of: ${Object.keys(OUTFIT_VERSIONS).join(', ')}`);
  }
  await loadSnapshot(folder);

  const runs: BenchRun[] = [];
  for (const version of versions) {
    runs.push(await runVersion(version));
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
