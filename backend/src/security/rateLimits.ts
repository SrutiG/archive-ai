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

/** Adding a single item, or learning about items from a dislike. Each makes at most one small AI call. */
export const itemLimiter = hourlyLimit('ITEM_RATE_LIMIT_PER_HOUR', 120, byUser);

/** Reading a photo, link or list for items. Someone adding their whole wardrobe sends many photos. */
export const foundItemsLimiter = hourlyLimit('FOUND_ITEMS_RATE_LIMIT_PER_HOUR', 80, byUser);

/** Product search, which pays for web searches. Adding clothes and going through a wardrobe search once per piece. */
export const searchLimiter = hourlyLimit('SEARCH_RATE_LIMIT_PER_HOUR', 80, byUser);

/** Pictures of outfits. Most requests open a saved one, which is free. */
export const pictureLimiter = hourlyLimit('PICTURE_RATE_LIMIT_PER_HOUR', 60, byUser);
