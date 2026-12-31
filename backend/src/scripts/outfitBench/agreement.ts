import { type Grade, type Grades, type Judgment, type Question, QUESTION_NAMES } from './grader';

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
  grades: Grades;
}

interface Verdicts {
  said: Grade['verdict'];
  graderSaid: Grade['verdict'];
}

const toVerdict = (failed: boolean): Grade['verdict'] => (failed ? 'fail' : 'pass');

export function describeAgreement(graded: GradedJudgment[]): string {
  // A like in the app does not say that nothing is wrong, and a dislike does not say what is
  const known = graded.flatMap(({ judgment: { problems }, grades }) => (problems ? [{ problems, grades }] : []));
  const askedAbout = (question: Question) => known.map(({ problems, grades }) => (
    { said: toVerdict(problems.includes(question)), graderSaid: grades[question].verdict }
  ));
  const anythingWrong = known.map(({ problems, grades }) => (
    { said: toVerdict(problems.length > 0), graderSaid: toVerdict(Object.values(grades).some(({ verdict }) => verdict === 'fail')) }
  ));
  return [
    ...QUESTION_NAMES.map(([question, name]) => countAgreement(name, askedAbout(question))),
    countAgreement('anything wrong', anythingWrong),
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
