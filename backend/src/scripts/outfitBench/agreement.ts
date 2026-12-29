import { type Grade, type Judgment, type Question, QUESTIONS } from './grader';

const GROUPS = 5;

/** An outfit with no known request counts as a request of its own. */
const requestOf = (judgment: Judgment) => judgment.prompt ?? judgment;

/**
 * Splits the judgments, so that the grader can judge each group knowing only the others. Outfits for the same
 * request stay together, because what was said about one gives away the next.
 */
export function splitJudgments(judgments: Judgment[]): Judgment[][] {
  const requests = [...new Set(judgments.map(requestOf))];
  return Array.from({ length: GROUPS }, (_, group) =>
    judgments.filter(judgment => requests.indexOf(requestOf(judgment)) % GROUPS === group)
  );
}

export interface GradedJudgment {
  judgment: Judgment;
  grades: Record<Question, Grade>;
}

interface Verdicts {
  said: Grade['verdict'];
  graderSaid: Grade['verdict'];
}

const toVerdict = (failed: boolean): Grade['verdict'] => (failed ? 'fail' : 'pass');

export function describeAgreement(graded: GradedJudgment[]): string {
  const askedAbout = (question: Question) => graded.flatMap(({ judgment: { problems }, grades }) => {
    // What is wrong for anyone says nothing about their own taste or the brief
    if (!problems || (question !== 'anyone' && problems.includes('anyone'))) return [];
    return [{ said: toVerdict(problems.includes(question)), graderSaid: grades[question].verdict }];
  });
  const wouldWear = graded.map(({ judgment, grades }) => (
    { said: judgment.verdict, graderSaid: toVerdict(grades.anyone.verdict === 'fail' || grades.person.verdict === 'fail') }
  ));
  return [
    ...Object.entries(QUESTIONS).map(([question, name]) => countAgreement(name, askedAbout(question as Question))),
    countAgreement('would not wear it, for either of the first two', wouldWear),
  ].join('\n');
}

/** Bad and good outfits apart, because a grader that fails everything catches every bad one. */
function countAgreement(name: string, verdicts: Verdicts[]): string {
  if (verdicts.length === 0) return `${name}: no judgments yet.`;
  const agreed = verdicts.filter(({ said, graderSaid }) => said === graderSaid).length;
  const shareFailed = (verdict: Grade['verdict']) => {
    const about = verdicts.filter(({ said }) => said === verdict);
    return `${about.filter(({ graderSaid }) => graderSaid === 'fail').length} of ${about.length}`;
  };
  return (
    `${name}: agrees on ${agreed} of ${verdicts.length} (${Math.round((agreed / verdicts.length) * 100)}%). ` +
    `Fails ${shareFailed('fail')} that they failed, and ${shareFailed('pass')} that they passed.`
  );
}
