import { database } from './connection';

/** Adds one to the day's count, unless that would pass the limit. Returns whether it did. */
export async function countPaidCall(day: string, limit: number): Promise<boolean> {
  const counted = await database.query(
    `INSERT INTO paid_calls (day, calls) VALUES ($1, 1)
     ON CONFLICT (day) DO UPDATE SET calls = paid_calls.calls + 1 WHERE paid_calls.calls < $2
     RETURNING day`,
    [day, limit]
  );
  return counted.length === 1;
}

export async function getPaidCalls(day: string): Promise<number> {
  const [row] = await database.query<{ calls: number }>('SELECT calls FROM paid_calls WHERE day = $1', [day]);
  return row?.calls ?? 0;
}
