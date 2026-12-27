import { database } from './connection';

/** Column names and values. An undefined value is stored as NULL. */
export type ColumnValues = Record<string, unknown>;

/**
 * Inserts all rows in one statement. They must have the same columns. With `replaceOn`, a row whose
 * value in that column already exists replaces the existing one.
 */
export async function insertRows(
  table: string,
  rows: ColumnValues[],
  { replaceOn }: { replaceOn?: string } = {}
): Promise<void> {
  if (rows.length === 0) {
    return;
  }
  const columns = Object.keys(rows[0]);
  const params: unknown[] = [];
  const tuples = rows.map(row => `(${columns.map(column => `$${params.push(row[column])}`).join(', ')})`);

  let sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${tuples.join(', ')}`;
  if (replaceOn) {
    const updates = columns.filter(column => column !== replaceOn).map(column => `${column} = EXCLUDED.${column}`);
    sql += ` ON CONFLICT (${replaceOn}) DO UPDATE SET ${updates.join(', ')}`;
  }
  await database.query(sql, params);
}

export async function updateRow(table: string, id: string, values: ColumnValues): Promise<void> {
  const columns = Object.keys(values);
  if (columns.length === 0) {
    return;
  }
  const updates = columns.map((column, index) => `${column} = $${index + 2}`);
  await database.query(`UPDATE ${table} SET ${updates.join(', ')} WHERE id = $1`, [id, ...Object.values(values)]);
}

export async function deleteRow(table: string, id: string): Promise<void> {
  await database.query(`DELETE FROM ${table} WHERE id = $1`, [id]);
}

export function toJson(value: object | null | undefined): string | null {
  return value ? JSON.stringify(value) : null;
}

/** Reads a JSON column. JSONB columns arrive already parsed, and TEXT ones as a string. */
export function readJson<T>(value: unknown): T | null {
  if (typeof value !== 'string') {
    return (value ?? null) as T | null;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

/** Reads a list of words. Some old rows hold a single word that is not JSON. */
export function readList(value: string | null): string[] {
  if (!value) {
    return [];
  }
  const list = readJson<unknown>(value);
  return Array.isArray(list) ? list.map(String).filter(Boolean) : [value];
}
