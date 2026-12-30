import * as Sentry from '@sentry/node';
import { getAppVersion } from './appVersion';

type Details = Record<string, unknown>;

/** The defaults send almost everything. `satisfies` breaks the build when an update adds something new to turn off. */
const NOTHING_PERSONAL = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies Sentry.ExhaustiveDataCollection;

/**
 * Starts sending errors to Sentry, if SENTRY_DSN is set. Only errors are sent: no request details, and
 * no trail of what happened before. Unhandled promise rejections also end up as uncaught exceptions.
 */
export function startErrorReports(): void {
  if (!process.env.SENTRY_DSN) return;

  Sentry.initWithoutDefaultIntegrations({
    dsn: process.env.SENTRY_DSN,
    release: getAppVersion(),
    integrations: [
      Sentry.onUncaughtExceptionIntegration(),
      Sentry.linkedErrorsIntegration(),
      Sentry.contextLinesIntegration(),
      Sentry.dedupeIntegration(),
    ],
    dataCollection: NOTHING_PERSONAL,
    includeServerName: false,
    maxBreadcrumbs: 0,
    initialScope: { tags: { app: 'server' } },
    beforeSend: withoutTypedText,
  });
}

/** Does nothing unless `startErrorReports` found a SENTRY_DSN. */
export function reportFailure(message: string, error: unknown, details: Details): void {
  if (error instanceof Error) {
    Sentry.captureException(error, { tags: { failure: message }, extra: details });
  } else {
    Sentry.captureMessage(message, { level: 'error', extra: details });
  }
}

function withoutTypedText(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  for (const exception of event.exception?.values ?? []) {
    exception.value = exception.value && hideTypedText(exception.value);
  }
  return event;
}

/**
 * Libraries quote what they could not read, as in `invalid input syntax for type integer: "size 9"`.
 * A quote can hold more quotes or be cut off, so everything after the first one goes.
 */
function hideTypedText(errorMessage: string): string {
  return errorMessage
    .replace(/".*/s, '(hidden)')
    .replace(/https?:\/\/\S+/g, '(link)')
    .replace(/\S+@\S+/g, '(email)');
}
