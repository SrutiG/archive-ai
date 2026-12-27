import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { PGlite } from '@electric-sql/pglite';
import { createPgConfig } from '@electric-sql/pglite/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import { SUPABASE_CERTIFICATE } from './supabaseCertificate';
import { log } from '../shared/log';

export interface Queryable {
  /** Runs one statement and returns its rows. Parameters are $1, $2 and so on. */
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
}

export interface Database extends Queryable {
  /** Runs the work in a transaction, which is undone if the work throws. */
  transaction<T>(work: (transaction: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const LOCAL_FOLDER = path.join(__dirname, '../../data/postgres');
const SLOW_QUERY_MS = 1000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 100;

/** PostgreSQL on a server, such as Supabase. */
export function connectToServer(url: string): Database {
  return createDatabase({
    ...(isSupabase(url) ? verifiedSupabase(url) : { connectionString: url }),
    max: url.includes('shared') ? 5 : 10, // Supabase's shared pooler has few connections to give
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  });
}

const isSupabase = (url: string): boolean => /\.supabase\.(co|com)$/.test(new URL(url).hostname);

/** Signs in only to a server that proves it is Supabase, so that nobody in between can pose as the database. */
function verifiedSupabase(url: string): PoolConfig {
  const address = new URL(url);
  // The driver lets these replace the setting below, and some of them turn the check off.
  address.searchParams.delete('sslmode');
  address.searchParams.delete('ssl');
  return { connectionString: address.href, ssl: { ca: SUPABASE_CERTIFICATE } };
}

/**
 * PostgreSQL inside this process, kept in a folder, or in memory for 'memory://'.
 * Only one process can use a folder at a time.
 */
export function openLocalDatabase(location = LOCAL_FOLDER): Database {
  if (!location.startsWith('memory://')) {
    fs.mkdirSync(path.dirname(location), { recursive: true });
  }
  const postgres = new PGlite(location);
  return createDatabase({ ...createPgConfig(postgres), max: 1 }, () => postgres.close());
}

function createDatabase(config: PoolConfig, afterClose?: () => Promise<void>): Database {
  const pool = new Pool(config);

  // The pool replaces idle connections that the server closes, which Supabase does routinely.
  // Without a listener, Node would treat the event as a crash.
  pool.on('error', error => log.warn('Lost an idle database connection', error));

  return {
    query: (sql, params) => queryWithRetry(pool, sql, params),

    async transaction(work) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const outcome = await work({
          query: async (sql, params) => (await client.query(sql, params)).rows,
        });
        await client.query('COMMIT');
        return outcome;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },

    async close() {
      await pool.end();
      await afterClose?.();
    },
  };
}

async function queryWithRetry<Row>(pool: Pool, sql: string, params?: unknown[], retries = 0): Promise<Row[]> {
  const startedAt = Date.now();
  try {
    const { rows } = await pool.query(sql, params);
    const duration = Date.now() - startedAt;
    if (duration > SLOW_QUERY_MS) {
      log.warn('Slow query', undefined, { ms: duration, sql: sql.slice(0, 100) });
    }
    return rows;
  } catch (error) {
    if (retries >= MAX_RETRIES || !isConnectionClosed(error)) {
      throw error;
    }
    await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * (retries + 1)));
    return queryWithRetry(pool, sql, params, retries + 1);
  }
}

/** Supabase's pooler reports a connection that it closed with code XX000 or one of these words. */
function isConnectionClosed(error: unknown): boolean {
  const { code, message } = error as { code?: string; message?: string };
  return code === 'XX000' || /shutdown|termination/.test(message ?? '');
}

let connected: Database | undefined;

function connect(): Database {
  const { DATABASE_URL, LOCAL_DATABASE_PATH } = process.env;
  connected ??= DATABASE_URL ? connectToServer(DATABASE_URL) : openLocalDatabase(LOCAL_DATABASE_PATH || undefined);
  return connected;
}

/** The app's database. It opens on first use, so importing this file costs nothing. */
export const database: Database = {
  query: (sql, params) => connect().query(sql, params),
  transaction: work => connect().transaction(work),
  close: async () => connected?.close(),
};
