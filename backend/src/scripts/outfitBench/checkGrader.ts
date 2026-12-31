/** Measures how often the grader agrees with what the user already said. See README.md. */
import * as db from '../../database';
import { describeAgreement, splitJudgments } from './agreement';
import { dollarsSpent } from './dollarsSpent';
import { COMPLAINTS, describeComplaints, gradeOutfit } from './grader';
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
    // The rest are likes and dislikes in the app, which do not say what is wrong
    return group.filter(({ complaints }) => complaints).map(judgment => ({ judgment, others }));
  });
  const graded = await mapInParallel(cases, async ({ judgment, others }) => (
    { judgment, grade: await gradeOutfit({ ...style, judgments: others }, judgment) }
  ));
  // Each paid call is counted there
  await db.closeDatabase();

  for (const { judgment, grade } of graded) {
    console.log([
      `\n${judgment.items.map(({ title }) => title).join(' + ')}`,
      `For: ${judgment.prompt ?? '-'}`,
      `They said ${judgment.verdict}: ${judgment.reason ?? '-'}`,
      `Complaints: ${judgment.complaints?.map(complaint => COMPLAINTS[complaint]).join(', ') ?? 'not asked'}`,
      ...describeComplaints(grade),
    ].join('\n'));
  }
  console.log(`\n${describeAgreement(graded)}\nSpent $${dollarsSpent().toFixed(2)}.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
