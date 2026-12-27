/** A request we refuse. `message` and `details` are sent to the browser, so they must be safe to show. */
export class RequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details: Record<string, unknown> = {}
  ) {
    super(message);
    this.name = 'RequestError';
  }
}
