import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

const digest = (text: string): Buffer => crypto.createHash('sha256').update(text).digest();

/** Refuses a request without the shared admin password, which is read only from the x-admin-password header. */
export function requireAdminPassword(req: Request, res: Response, next: NextFunction) {
  const required = process.env.ADMIN_PASSWORD;
  if (!required?.trim()) {
    return res.status(500).json({ error: 'Admin portal not configured. Set ADMIN_PASSWORD on the server.' });
  }
  const provided = req.get('x-admin-password') ?? '';
  // Hashing gives both sides the same length, which a constant-time comparison needs.
  if (!crypto.timingSafeEqual(digest(provided), digest(required))) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}
