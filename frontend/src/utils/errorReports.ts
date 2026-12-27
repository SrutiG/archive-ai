import * as Sentry from '@sentry/browser';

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
  frameContextLines: 0,
} satisfies Sentry.ExhaustiveDataCollection;

/** Closing or reloading a page cancels its requests, and each one then fails although nothing is wrong. */
let isPageClosing = false;

/**
 * Starts sending errors to Sentry, if the app was built with VITE_SENTRY_DSN. Only errors are sent: no
 * recordings, no trail of clicks, and not the page's address, which holds a login token after sign-in.
 */
export function startErrorReports(): void {
  if (!import.meta.env.VITE_SENTRY_DSN) return;

  window.addEventListener('pagehide', () => { isPageClosing = true; });
  // The browser can bring back a page that was left
  window.addEventListener('pageshow', () => { isPageClosing = false; });

  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    defaultIntegrations: false,
    integrations: [
      Sentry.globalHandlersIntegration(),
      Sentry.browserApiErrorsIntegration(),
      Sentry.linkedErrorsIntegration(),
      Sentry.dedupeIntegration(),
    ],
    dataCollection: NOTHING_PERSONAL,
    maxBreadcrumbs: 0,
    initialScope: { tags: { app: 'website' } },
    beforeSend: event => (isPageClosing ? null : withoutTypedText(event)),
  });
}

/** Call this when something failed that the user will notice. `message` says what, the same way each time. */
export function reportFailure(message: string, error?: unknown): void {
  console.error(message, error);
  if (error instanceof Error) {
    Sentry.captureException(error, { tags: { failure: message } });
  } else {
    Sentry.captureMessage(message, 'error');
  }
}

function withoutTypedText(event: Sentry.ErrorEvent): Sentry.ErrorEvent {
  for (const exception of event.exception?.values ?? []) {
    exception.value = exception.value && hideTypedText(exception.value);
  }
  return event;
}

/** The browser and the server can quote what someone typed. The server's `errorReports.ts` does the same. */
function hideTypedText(errorMessage: string): string {
  return errorMessage
    .replace(/".*/s, '(hidden)')
    .replace(/https?:\/\/\S+/g, '(link)')
    .replace(/\S+@\S+/g, '(email)');
}
