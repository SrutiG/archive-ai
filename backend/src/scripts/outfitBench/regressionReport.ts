import type { CheckCount } from './checks';

export interface RegressionAnswer {
  prompt: string;
  /** What is wrong with the set as a whole. */
  problems: string[];
  /** Why there are no outfits. */
  failure?: string;
  outfits: Array<{
    itemIds: string[];
    titles: string[];
    worn: string[];
    /** Why the outfit works, and the tips: the person judges these too. */
    reason: string;
    tips: string[];
    hairTip?: string;
    problems: string[];
    /** Why the graders turned it down. */
    critiques: string[];
  }>;
}

export interface RegressionRun {
  strategy: string;
  model: string;
  ranAt: string;
  dollars: number;
  counts: CheckCount[];
  answers: RegressionAnswer[];
}

/** With some 20 checks in a run, 5% would often sound a false alarm. */
const LARGEST_CHANCE_OF_LUCK = 0.01;

/**
 * The chance of at least this many failures now if nothing had changed since the baseline (Fisher's exact test).
 * The AI answers differently each time, so a few more failures than before mean nothing by themselves.
 */
export function chanceOfLuck(before: CheckCount, now: CheckCount): number {
  const failed = before.failed + now.failed;
  const ways = (failedNow: number) => logChoose(now.checked, failedNow) + logChoose(before.checked, failed - failedNow);
  const all = logChoose(before.checked + now.checked, failed);
  let chance = 0;
  for (let failedNow = now.failed; failedNow <= Math.min(failed, now.checked); failedNow++) {
    chance += Math.exp(ways(failedNow) - all);
  }
  return chance;
}

function logChoose(from: number, picked: number): number {
  let sum = 0;
  for (let step = 1; step <= picked; step++) {
    sum += Math.log((from - picked + step) / step);
  }
  return sum;
}

/** The checks that fail this run. Without a baseline, only the ones that must never happen. */
export function findRegressions(run: RegressionRun, baseline?: RegressionRun): string[] {
  return run.counts
    .filter(now => {
      if (now.mustNeverHappen) return now.failed > 0;
      const before = baseline?.counts.find(({ problem }) => problem === now.problem);
      return before !== undefined && chanceOfLuck(before, now) < LARGEST_CHANCE_OF_LUCK;
    })
    .map(({ problem }) => problem);
}

export function writeRegressionReport(run: RegressionRun, baseline?: RegressionRun): string {
  const regressions = findRegressions(run, baseline);
  const rows = run.counts.map(now => {
    const before = baseline?.counts.find(({ problem }) => problem === now.problem);
    return `| ${[now.problem, before ? share(before) : 'not measured', share(now), regressions.includes(now.problem) ? '**worse**' : ''].join(' | ')} |`;
  });
  return [
    `# ${regressions.length > 0 ? `Failed: ${regressions.join('; ')}` : 'Passed'}`,
    `${run.strategy} on ${run.model}, ${run.ranAt}. $${run.dollars.toFixed(2)}.`,
    `| Problem | Baseline | Now | |\n| --- | --- | --- | --- |\n${rows.join('\n')}`,
    ...run.answers.map(describeAnswer),
  ].join('\n\n') + '\n';
}

const share = ({ failed, checked }: CheckCount): string => `${failed} of ${checked}`;

function describeAnswer({ prompt, problems, failure, outfits }: RegressionAnswer): string {
  const lines = outfits.map(outfit => {
    const notes = [...outfit.worn, ...(outfit.hairTip ? [`Hair: ${outfit.hairTip}`] : []), ...outfit.problems.map(problem => `**${problem}**`)];
    return `- ${outfit.titles.join(' + ')}${notes.length > 0 ? ` (${notes.join('; ')})` : ''}${outfit.critiques.map(critique => `\n  - ${critique}`).join('')}`;
  });
  const heading = [`## ${prompt}`, failure, problems.length > 0 && `**${problems.join('; ')}**`].filter(Boolean).join('\n\n');
  return `${heading}\n\n${lines.join('\n') || 'No outfits.'}`;
}
