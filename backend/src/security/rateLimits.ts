import type { Request } from 'express';
import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { readLimit } from '../shared/readLimit';

const HOUR_MS = 60 * 60 * 1000;

function hourlyLimit(
  envName: string,
  fallback: number,
  keyFor: (req: Request) => string
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: HOUR_MS,
    limit: () => readLimit(envName, fallback),
    keyGenerator: keyFor,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a while and try again.' },
  });
}

const byUser = (req: Request): string => {
  if (!req.userId) {
    throw new Error('Rate limits must run after requireAuth');
  }
  return req.userId;
};

// Counts are kept in memory: they are per server process and reset on restart.

/** Outfit, explore and quick-entry generation, plus page scraping. */
export const aiLimiter = hourlyLimit('AI_RATE_LIMIT_PER_HOUR', 30, byUser);

/** Adding single items, which makes at most one small AI call each. */
export const itemLimiter = hourlyLimit('ITEM_RATE_LIMIT_PER_HOUR', 120, byUser);

/** Product search, which pays for web searches. */
export const searchLimiter = hourlyLimit('SEARCH_RATE_LIMIT_PER_HOUR', 30, byUser);

/** AI generation in the admin portal, which has one shared password. */
export const adminAiLimiter = hourlyLimit('ADMIN_AI_RATE_LIMIT_PER_HOUR', 30, () => 'admin');

/**
 * Wrong admin passwords. Counted for everyone together, because there is one shared password and a
 * caller can fake the address that a proxy passes on. While it is locked, the right password is
 * refused too: otherwise guessing would still work.
 */
export const adminPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => readLimit('ADMIN_PASSWORD_ATTEMPTS', 10),
  keyGenerator: () => 'admin',
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => res.statusCode !== 401,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many wrong passwords. Please wait 15 minutes and try again.' },
});
