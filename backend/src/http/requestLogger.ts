import type { NextFunction, Request, Response } from 'express';
import { log } from '../shared/log';

/** One entry per request. Never logs bodies: they hold body measurements. */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const { method, path } = req; // routers rewrite req.path before the response finishes
  const startedAt = Date.now();
  res.on('finish', () => {
    log.info(`${method} ${path}`, { status: res.statusCode, ms: Date.now() - startedAt });
  });
  next();
}
