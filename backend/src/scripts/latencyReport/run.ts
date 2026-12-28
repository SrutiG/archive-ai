/**
 * Reads the live server's logs from Render and prints how long each feature takes.
 *
 *   npm run latency-report                  the last 7 days
 *   npm run latency-report -- --days 1      the last day
 *
 * Needs RENDER_API_KEY in backend/.env.
 */
import { parseArgs } from 'util';
import dotenv from 'dotenv';
import { readServerLogs } from './renderLogs';
import { writeLatencyReport } from './report';

dotenv.config();

const DAY_MS = 24 * 60 * 60 * 1000;

/** Goes to stderr, so that a report saved to a file holds only the report. */
function showProgress(lineCount: number) {
  console.error(`${lineCount} log entries read`);
}

async function main() {
  const { values } = parseArgs({ options: { days: { type: 'string', default: '7' } } });
  const days = Number(values.days);
  if (!(days > 0)) {
    throw new Error('--days must be a number above 0');
  }
  console.error('Reading the logs from Render. This can take a few minutes.');
  const lines = await readServerLogs(new Date(Date.now() - days * DAY_MS), showProgress);
  console.log(writeLatencyReport(lines));
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
