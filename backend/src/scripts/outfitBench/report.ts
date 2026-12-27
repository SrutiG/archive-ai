/** One outfit that a strategy made, with what the checks and the grader said about it. */
export interface BenchOutfit {
  itemIds: string[];
  titles: string[];
  problems: string[];
  graderProblems: string[];
  /** The grader's 0 to 100 chance that the user likes it. */
  chance: number;
}

export interface BenchAnswer {
  prompt: string;
  seconds: number;
  /** Why the strategy made no outfits. */
  failure?: string;
  outfits: BenchOutfit[];
  /** How far each outfit's grade is above the first strategy's outfit, judged side by side. */
  leads?: number[];
}

export interface BenchRun {
  strategy: string;
  ranAt: string;
  model: string;
  dollars: number;
  answers: BenchAnswer[];
}

const RESAMPLES = 2000;

/** The first run is the one that the others are compared with. */
export function writeReport(runs: BenchRun[]): string {
  const [baseline, ...others] = runs;
  const rows = runs.map(run => {
    const outfits = run.answers.flatMap(answer => answer.outfits);
    const flawed = outfits.filter(outfit => outfit.problems.length > 0).length;
    return `| ${[
      run.strategy,
      run.model,
      `${run.answers.filter(answer => answer.outfits.length > 0).length} of ${run.answers.length}`,
      outfits.length,
      flawed,
      average(run.answers.map(gradeOf)).toFixed(0),
      average(run.answers.map(answer => answer.seconds)).toFixed(0),
      ((run.dollars / run.answers.length) * 1000).toFixed(2),
    ].join(' | ')} |`;
  });
  return [
    '# Outfit test bench',
    '| Strategy | Model | Requests answered | Outfits | Failed a check | Average grade | Seconds | Dollars per 1,000 requests |\n' +
      '| --- | --- | --- | --- | --- | --- | --- | --- |\n' +
      rows.join('\n'),
    'The grade is the predicted chance, from 0 to 100, that you would like an outfit. A request without outfits counts as 0.',
    ...others.map(run => describeDifference(baseline, run)),
    ...baseline.answers.map(({ prompt }) => describeRequest(prompt, runs)),
  ].join('\n\n') + '\n';
}

const average = (numbers: number[]): number => numbers.reduce((sum, number) => sum + number, 0) / (numbers.length || 1);

const gradeOf = (answer: BenchAnswer): number => average(answer.outfits.map(outfit => outfit.chance));

/** Resamples the requests, because a few lucky ones can make either strategy look better. */
function describeDifference(baseline: BenchRun, run: BenchRun): string {
  const differences = run.answers.flatMap(({ leads }) => (leads?.length ? [average(leads)] : []));
  if (differences.length === 0) {
    return `**${run.strategy} against ${baseline.strategy}:** no request was answered by both.`;
  }
  const resampled = Array.from({ length: RESAMPLES }, () =>
    average(differences.map(() => differences[Math.floor(Math.random() * differences.length)]))
  ).sort((a, b) => a - b);
  const low = resampled[Math.floor(RESAMPLES * 0.025)];
  const high = resampled[Math.floor(RESAMPLES * 0.975)];
  const verdict = low > 0 || high < 0 ? 'The grader sees a clear difference.' : 'Too close to call.';
  return (
    `**${run.strategy} against ${baseline.strategy}, side by side:** ${signed(average(differences))} points ` +
    `(95% range ${signed(low)} to ${signed(high)}, ${differences.length} requests that both answered). ${verdict}`
  );
}

const signed = (number: number): string => `${number < 0 ? '' : '+'}${number.toFixed(0)}`;

function describeRequest(prompt: string, runs: BenchRun[]): string {
  const answers = runs.map(run => {
    const answer = run.answers.find(other => other.prompt === prompt);
    const outfits = answer?.outfits.map(({ titles, chance, problems, graderProblems }) => {
      const notes = [...problems, ...graderProblems].join('; ');
      return `- **${chance}** ${titles.join(' + ')}${notes && ` (${notes})`}`;
    });
    return `### ${run.strategy}\n${outfits?.join('\n') || `- No outfits. ${answer?.failure ?? ''}`}`;
  });
  return [`## ${prompt}`, ...answers].join('\n\n');
}
