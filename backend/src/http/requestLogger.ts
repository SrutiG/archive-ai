import type { NextFunction, Request, Response } from 'express';

/** One line per request. Never logs bodies: they hold body measurements and the admin password. */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const { method, path } = req; // routers rewrite req.path before the response finishes
  const startedAt = Date.now();
  res.on('finish', () => {
    console.log(`${method} ${path} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
}
