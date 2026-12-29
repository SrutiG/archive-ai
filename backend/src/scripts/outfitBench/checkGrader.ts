/** Measures how often the graders agree with what the user already said. See README.md. */
import * as db from '../../database';
import { describeAgreement, splitJudgments } from './agreement';
import { dollarsSpent } from './dollarsSpent';
import { gradeForAnyone, gradeForPerson } from './grader';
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
  const graded = await mapInParallel(cases, async ({ judgment, others }) => {
    const [forAnyone, forPerson] = await Promise.all([
      gradeForAnyone(judgment),
      gradeForPerson({ ...style, judgments: others }, judgment),
    ]);
    return { judgment, forAnyone: forAnyone.verdict, forPerson: forPerson.verdict, critiques: [forAnyone, forPerson] };
  });
  // Each paid call is counted there
  await db.closeDatabase();

  for (const { judgment, critiques } of graded) {
    const [forAnyone, forPerson] = critiques;
    console.log([
      `\n${judgment.items.map(({ title }) => title).join(' + ')}`,
      `For: ${judgment.prompt ?? '-'}`,
      `They said ${judgment.verdict}${judgment.wrongForAnyone ? ' for anyone' : ''}: ${judgment.reason ?? '-'}`,
      `Anyone: ${forAnyone.verdict}. ${forAnyone.critique}`,
      `Their style: ${forPerson.verdict}. ${forPerson.critique}`,
    ].join('\n'));
  }
  console.log(`\n${describeAgreement(graded)}\nSpent $${dollarsSpent().toFixed(2)}.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
