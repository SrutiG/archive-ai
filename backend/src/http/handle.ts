import type { Request, RequestHandler, Response } from 'express';
import { sendAIError } from '../aiClient';
import { RequestError } from '../shared/requestError';

/**
 * Wraps a route so that it can throw instead of building error responses.
 * `failureMessage` is what the user sees when something unexpected goes wrong.
 */
export function handle(
  failureMessage: string,
  handler: (req: Request, res: Response) => Promise<unknown>
): RequestHandler {
  return async (req, res) => {
    try {
      await handler(req, res);
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.status).json({ error: error.message, ...error.details });
        return;
      }
      console.error(`${failureMessage}:`, error);
      if (!sendAIError(res, error)) {
        res.status(500).json({ error: failureMessage });
      }
    }
  };
}
