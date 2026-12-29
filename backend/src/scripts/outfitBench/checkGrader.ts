/** Measures how often the graders agree with what the user already said. See README.md. */
import * as db from '../../database';
import { describeAgreement, splitJudgments } from './agreement';
import { dollarsSpent } from './dollarsSpent';
import { gradeOutfit, QUESTIONS } from './grader';
import { mapInParallel } from './mapInParallel';
import { loadPersonalStyle, loadSnapshot } from './snapshot';

async function main() {
  const [folder] = process.argv.slice(2);
  if (!folder) {
    throw new Error('Give a snapshot folder');
  }
  await loadSnapshot(folder);
  const style = await loadPersonalStyle(folder);
  const { judgments } = style;

  const cases = splitJudgments(judgments).flatMap(group => {
    const others = judgments.filter(judgment => !group.includes(judgment));
    return group.map(judgment => ({ judgment, others }));
  });
  const graded = await mapInParallel(cases, async ({ judgment, others }) => (
    { judgment, grades: await gradeOutfit({ ...style, judgments: others }, judgment) }
  ));
  // Each paid call is counted there
  await db.closeDatabase();

  for (const { judgment, grades } of graded) {
    console.log([
      `\n${judgment.items.map(({ title }) => title).join(' + ')}`,
      `For: ${judgment.prompt ?? '-'}`,
      `They said ${judgment.verdict}: ${judgment.reason ?? '-'}`,
      `Problems they named: ${judgment.problems?.map(question => QUESTIONS[question]).join(', ') ?? 'not asked'}`,
      `Grader on what is wrong for anyone: ${grades.anyone.verdict}. ${grades.anyone.critique}`,
      `Grader on their style: ${grades.person.verdict}. ${grades.person.critique}`,
      `Grader on the brief: ${grades.brief.verdict}. ${grades.brief.critique}`,
    ].join('\n'));
  }
  console.log(`\n${describeAgreement(graded)}\nSpent $${dollarsSpent().toFixed(2)}.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
