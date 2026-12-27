import * as db from '../database';
import { readLimit } from '../shared/readLimit';

const DEFAULT_DAILY_LIMIT = 500;

/**
 * Counts one paid request for the whole app. Returns false when today's limit (UTC) is already used up.
 * The count is in the database, so a restart does not reset it.
 */
export async function countPaidCall(): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  return db.countPaidCall(day, readLimit('PAID_CALLS_PER_DAY', DEFAULT_DAILY_LIMIT));
}
