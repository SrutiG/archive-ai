/** Makes outfits for the test requests, and compares what is wrong with them to the baseline. See README.md. */
import fs from 'fs';
import path from 'path';
import { AIServiceError } from '../../aiClient';
import * as db from '../../database';
import type { OutfitStrategy, WardrobeItem } from '../../domain';
import { prepareBrief } from '../../services/outfitGeneration';
import { isStrategy, OUTFIT_GENERATORS, type OutfitBrief, type OutfitSet } from '../../services/outfitGenerators';
import { type CheckContext, type CheckCount, countProblems, findProblems, findSetProblems } from './checks';
import { dollarsSpent } from './dollarsSpent';
import { type Grade, gradeOutfit, type PersonalStyle, type Question, QUESTIONS } from './grader';
import { mapInParallel } from './mapInParallel';
import type { PersonalCheck } from './personalChecks';
import { findRegressions, type RegressionAnswer, type RegressionRun, writeRegressionReport } from './regressionReport';
import { BENCH_USER, findDisliked, loadPersonalChecks, loadPersonalStyle, loadSnapshot } from './snapshot';
import { TEST_REQUESTS, toOutfitRequest } from './testRequests';

/** The same request gives other outfits each time, and one try is too few to tell a change from luck. */
const TIMES_EACH = 2;
const SAVE_BASELINE = '--save-baseline';
const GRADE = '--grade';

interface TestedAnswer {
  prompt: string;
  failure?: string;
  set: OutfitSet;
  context: CheckContext;
  /** For each outfit, when the graders were asked about this answer. */
  grades?: Array<Record<Question, Grade>>;
}

async function answerTestRequests(strategy: OutfitStrategy, personalChecks: PersonalCheck[]): Promise<TestedAnswer[]> {
  const allItems = await db.getItemsByUser(BENCH_USER);
  const disliked = findDisliked(await db.getFeedback(BENCH_USER), allItems);
  const requests = Array.from({ length: TIMES_EACH }, () => TEST_REQUESTS).flat();
  return mapInParallel(requests, async testRequest => {
    const { include, ...expectations } = testRequest;
    const included = allItems.find(item => include && item.subCategory === include);
    const request = toOutfitRequest(testRequest, included ? [included.id] : []);
    const brief = await prepareBrief(BENCH_USER, allItems, request);
    return {
      prompt: [request.prompt, included && `(with ${included.title})`].filter(Boolean).join(' '),
      ...(await makeOutfits(strategy, brief)),
      context: { ...expectations, ...brief, disliked, personalChecks },
    };
  });
}

/** An answer without usable outfits is a finding about the strategy. Any other failure says nothing about it, so it stops the run. */
async function makeOutfits(strategy: OutfitStrategy, brief: OutfitBrief): Promise<{ set: OutfitSet; failure?: string }> {
  try {
    return { set: await OUTFIT_GENERATORS[strategy].makeOutfits(brief) };
  } catch (error) {
    if (!(error instanceof AIServiceError) || error.code !== 'bad_response') throw error;
    return { set: { outfits: [], fahrenheit: null }, failure: error.message };
  }
}

const QUESTION_NAMES = Object.entries(QUESTIONS) as Array<[Question, string]>;

/** Only the first answer to each request. Three grades for each outfit cost more than making it, and count towards the app's daily limit. */
const gradeAnswers = (answers: TestedAnswer[], style: PersonalStyle): Promise<TestedAnswer[]> =>
  mapInParallel(answers, async (answer, index) => {
    if (index >= TEST_REQUESTS.length) return answer;
    const grades = await Promise.all(answer.set.outfits.map(outfit => gradeOutfit(style, { ...outfit, prompt: answer.prompt })));
    return { ...answer, grades };
  });

/** Counted like any other problem, so that the baseline shows when the graders start to turn down more. */
function countTurnedDown(answers: TestedAnswer[]): CheckCount[] {
  const grades = answers.flatMap(answer => answer.grades ?? []);
  if (grades.length === 0) return [];
  return QUESTION_NAMES.map(([question, name]) => ({
    problem: `${name}, says the grader`,
    mustNeverHappen: false,
    checked: grades.length,
    failed: grades.filter(grade => grade[question].verdict === 'fail').length,
  }));
}

const describeGrades = (grades: Record<Question, Grade>): string[] =>
  QUESTION_NAMES
    .filter(([question]) => grades[question].verdict === 'fail')
    .map(([question, name]) => `Grader, ${name}: ${grades[question].critique}`);

function describeAnswer({ prompt, failure, set, context, grades }: TestedAnswer): RegressionAnswer {
  const problems = findProblems(set.outfits, context);
  const titleOf = (id: string) => context.wardrobe.find((item: WardrobeItem) => item.id === id)?.title;
  return {
    prompt,
    failure,
    problems: findSetProblems(set, context),
    outfits: set.outfits.map(({ items, worn, reason, tips, hairTip }, index) => ({
      itemIds: items.map(({ id }) => id),
      titles: items.map(({ title }) => title),
      worn: worn.map(({ itemId, how }) => `${titleOf(itemId)}: ${how}`),
      reason,
      tips,
      hairTip,
      problems: problems[index],
      critiques: grades ? describeGrades(grades[index]) : [],
    })),
  };
}

function readBaseline(file: string): RegressionRun | undefined {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined;
}

async function main() {
  const words = process.argv.slice(2);
  const [folder, strategy = 'stylist'] = words.filter(word => ![SAVE_BASELINE, GRADE].includes(word));
  if (!folder || !isStrategy(strategy)) {
    throw new Error(`Give a snapshot folder, and a strategy if it is not the stylist: ${Object.keys(OUTFIT_GENERATORS).join(', ')}`);
  }
  await loadSnapshot(folder);
  const answers = await answerTestRequests(strategy, loadPersonalChecks(folder));
  const tested = words.includes(GRADE) ? await gradeAnswers(answers, await loadPersonalStyle(folder)) : answers;
  await db.closeDatabase();

  const ranAt = new Date().toISOString();
  const run: RegressionRun = {
    strategy,
    model: OUTFIT_GENERATORS[strategy].model,
    ranAt,
    dollars: dollarsSpent(),
    counts: [...countProblems(tested), ...countTurnedDown(tested)],
    answers: tested.map(describeAnswer),
  };
  const baselineFile = path.join(folder, 'baseline.json');
  const baseline = readBaseline(baselineFile);
  const runFolder = path.join(folder, 'runs', ranAt.replace(/:/g, '-').slice(0, 19));
  fs.mkdirSync(runFolder, { recursive: true });
  fs.writeFileSync(path.join(runFolder, 'regression.json'), JSON.stringify(run, null, 2));
  const report = writeRegressionReport(run, baseline);
  fs.writeFileSync(path.join(runFolder, 'regression.md'), report);
  if (words.includes(SAVE_BASELINE)) {
    fs.writeFileSync(baselineFile, JSON.stringify(run, null, 2));
  }

  console.log(`${report.split('\n## ')[0]}\nWrote ${runFolder}/regression.md`);
  if (findRegressions(run, baseline).length > 0) {
    process.exitCode = 1;
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
