import fs from 'fs';
import path from 'path';
import * as db from '../../database';
import { insertRows } from '../../database/rows';

/** Database rows by table, without the user's id. */
type Snapshot = Record<string, Array<Record<string, unknown>>>;

export const BENCH_USER = 'bench-user';

/** Puts a copy of one user's wardrobe in a database in memory, so that nothing here can reach the live one. */
export async function loadSnapshot(folder: string): Promise<void> {
  process.env.DATABASE_URL = '';
  process.env.LOCAL_DATABASE_PATH = 'memory://';
  const snapshot: Snapshot = JSON.parse(fs.readFileSync(path.join(folder, 'snapshot.json'), 'utf8'));

  await db.initializeSchema();
  await db.createUser(BENCH_USER, 'Bench', new Date().toISOString());
  for (const [table, rows] of Object.entries(snapshot)) {
    for (const row of rows) {
      await insertRows(table, [{ ...row, user_id: BENCH_USER }]);
    }
  }
}
