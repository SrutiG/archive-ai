import type { Database } from './connection';

/**
 * Closes Supabase's public data API. The browser holds the project's publishable key, which can read
 * any public table that has row level security off. The app reaches its tables only through this
 * server, which owns them and so is not restricted, so security is on with no policies.
 *
 * One table at a time, so that live traffic never waits for a lock on all of them.
 */
export async function closePublicAccess(database: Database, ownTables: string[]): Promise<void> {
  const open = await database.query<{ tablename: string }>(
    'SELECT tablename FROM pg_tables WHERE schemaname = current_schema() AND NOT rowsecurity'
  );
  for (const { tablename } of open) {
    if (ownTables.includes(tablename)) {
      await database.query(`ALTER TABLE ${tablename} ENABLE ROW LEVEL SECURITY`);
    }
  }
}
