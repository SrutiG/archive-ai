import { type Complaint, COMPLAINT_NAMES, type Grade, isLikely, type Judgment } from './grader';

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
  grade: Grade;
}

interface Answers {
  theyComplained: boolean;
  graderComplained: boolean;
}

export function describeAgreement(graded: GradedJudgment[]): string {
  // A like in the app does not say that nothing is wrong, and a dislike does not say what is
  const known = graded.flatMap(({ judgment: { complaints }, grade }) => (complaints ? [{ complaints, grade }] : []));
  const askedAbout = (complaint: Complaint) => known.map(({ complaints, grade }) => (
    { theyComplained: complaints.includes(complaint), graderComplained: isLikely(complaint, grade) }
  ));
  const anythingWrong = known.map(({ complaints, grade }) => (
    { theyComplained: complaints.length > 0, graderComplained: COMPLAINT_NAMES.some(([complaint]) => isLikely(complaint, grade)) }
  ));
  return [
    ...COMPLAINT_NAMES.map(([complaint, name]) => countCaught(name, askedAbout(complaint))),
    countCaught('anything wrong', anythingWrong),
    compareExcitement(graded),
  ].join('\n');
}

/** Bad and good outfits apart, because a grader that complains about everything catches every bad one. */
function countCaught(name: string, answers: Answers[]): string {
  const countAmong = (theyComplained: boolean) => {
    const about = answers.filter(answer => answer.theyComplained === theyComplained);
    return `${about.filter(({ graderComplained }) => graderComplained).length} of ${about.length}`;
  };
  return `${name}: caught ${countAmong(true)}, false alarms ${countAmong(false)}.`;
}

/** Takes every exciting outfit with every one that was only fine. Half right is what guessing gets. */
function compareExcitement(graded: GradedJudgment[]): string {
  const chancesFor = (asked: Judgment['excitement']) =>
    graded.filter(({ judgment }) => judgment.verdict === 'pass' && judgment.excitement === asked).map(({ grade }) => grade.excited);
  const fine = chancesFor('fine');
  const pairs = chancesFor('excited').flatMap(exciting => fine.map(other => Math.sign(exciting - other)));
  const right = pairs.reduce((total, sign) => total + (sign + 1) / 2, 0);
  return `exciting above fine: right for ${right} of ${pairs.length} pairs.`;
}
