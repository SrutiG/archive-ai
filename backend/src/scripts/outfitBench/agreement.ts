import type { Grade, Judgment } from './grader';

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

/** The two graders' answers about one outfit that the person judged. */
export interface GradedJudgment {
  judgment: Judgment;
  forAnyone: Grade['verdict'];
  forPerson: Grade['verdict'];
}

interface Verdicts {
  said: Grade['verdict'];
  graderSaid: Grade['verdict'];
}

export function describeAgreement(graded: GradedJudgment[]): string {
  const verdict = (failed: boolean) => (failed ? 'fail' : 'pass');
  const labelled = graded.filter(({ judgment }) => judgment.wrongForAnyone !== undefined);
  return [
    countAgreement('Wrong for anyone', labelled.map(({ judgment, forAnyone }) => (
      { said: verdict(judgment.wrongForAnyone === true), graderSaid: forAnyone }
    ))),
    // What is wrong for anyone says nothing about their own taste
    countAgreement('Not their style', labelled.filter(({ judgment }) => !judgment.wrongForAnyone).map(({ judgment, forPerson }) => (
      { said: judgment.verdict, graderSaid: forPerson }
    ))),
    countAgreement('Turned down for either reason', graded.map(({ judgment, forAnyone, forPerson }) => (
      { said: judgment.verdict, graderSaid: verdict(forAnyone === 'fail' || forPerson === 'fail') }
    ))),
  ].join('\n');
}

/** Bad and good outfits apart, because a grader that fails everything catches every bad one. */
function countAgreement(question: string, verdicts: Verdicts[]): string {
  if (verdicts.length === 0) return `${question}: no judgments yet.`;
  const agreed = verdicts.filter(({ said, graderSaid }) => said === graderSaid).length;
  const shareFailed = (verdict: Grade['verdict']) => {
    const about = verdicts.filter(({ said }) => said === verdict);
    return `${about.filter(({ graderSaid }) => graderSaid === 'fail').length} of ${about.length}`;
  };
  return (
    `${question}: agrees on ${agreed} of ${verdicts.length} (${Math.round((agreed / verdicts.length) * 100)}%). ` +
    `Fails ${shareFailed('fail')} that they failed, and ${shareFailed('pass')} that they passed.`
  );
}
