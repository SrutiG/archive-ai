import { reportFailure } from './errorReports';

type Level = 'info' | 'warn' | 'error';
type Details = Record<string, string | number | boolean | undefined>;

const loggedErrors = new WeakSet<Error>();

/**
 * The server's only way to write logs. In production, each entry is one line of JSON, because Render
 * splits an entry at every line break and reads its level from the "level" field.
 */
export const log = {
  info: (message: string, details?: Details) => write('info', message, details),

  /** Something failed, and the app carried on without it. */
  warn: (message: string, error?: unknown, details?: Details) => write('warn', message, { ...details, error }),

  /** Something failed, and someone did not get what they asked for. These also go to Sentry. */
  error: (message: string, error?: unknown, details?: Details) => write('error', message, { ...details, error }),
};

function write(level: Level, message: string, { error, ...details }: Record<string, unknown> = {}): void {
  if (wasLogged(error)) return;
  if (level === 'error') reportFailure(message, error, details);

  const allDetails = error === undefined ? details : { ...details, error: describeError(error) };
  if (process.env.NODE_ENV === 'production') {
    console[level](JSON.stringify({ level, message, ...allDetails }));
  } else {
    console[level](message, ...(Object.keys(allDetails).length > 0 ? [allDetails] : []));
  }
}

/** True for an error that was logged before and then passed on, so that it is not logged twice. */
function wasLogged(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (loggedErrors.has(error)) return true;
  loggedErrors.add(error);
  return false;
}

/** Picks fields by name, because errors from libraries can also hold request headers and rows of data. */
function describeError(error: unknown): unknown {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const { code, status } = error as { code?: unknown; status?: unknown };
  const cause = error.cause === undefined ? undefined : describeError(error.cause);
  return { code, status, stack: error.stack ?? error.message, cause };
}
