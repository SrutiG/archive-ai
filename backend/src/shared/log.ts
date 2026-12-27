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
  warn: (message: string, error?: unknown, details?: Details) => writeFailure('warn', message, error, details),

  /** Something failed, and someone did not get what they asked for. */
  error: (message: string, error?: unknown, details?: Details) => writeFailure('error', message, error, details),
};

/** An error that is passed on after it was logged is not logged a second time. */
function writeFailure(level: Level, message: string, error: unknown, details?: Details): void {
  if (error instanceof Error) {
    if (loggedErrors.has(error)) return;
    loggedErrors.add(error);
  }
  write(level, message, { ...details, ...(error === undefined ? undefined : { error: describeError(error) }) });
}

function write(level: Level, message: string, details: Record<string, unknown> = {}): void {
  if (process.env.NODE_ENV === 'production') {
    console[level](JSON.stringify({ level, message, ...details }));
  } else {
    console[level](message, ...(Object.keys(details).length > 0 ? [details] : []));
  }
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
