import * as db from '../database';
import { RequestError } from '../shared/requestError';

const DEFAULT_CLICKS_PER_DAY = 10;

interface OutfitQuota {
  clicksUsed: number;
  maxClicks: number;
}

const today = (): string => new Date().toDateString();

/** Outfit generations used today, and the user's limit. The stored count is reset by the first read of a new day. */
export async function getOutfitQuota(userId: string): Promise<OutfitQuota> {
  const record = await db.getUserData(userId);
  const maxClicks = record.outfit_generations_per_day ?? DEFAULT_CLICKS_PER_DAY;
  if (record.last_click_reset_date !== today()) {
    await db.updateUserData(userId, 0, today());
    return { clicksUsed: 0, maxClicks };
  }
  return { clicksUsed: record.outfit_generation_clicks, maxClicks };
}

export async function requireClicksLeft(userId: string): Promise<OutfitQuota> {
  const quota = await getOutfitQuota(userId);
  if (quota.clicksUsed >= quota.maxClicks) {
    throw new RequestError(429, 'Daily limit reached. Please try again tomorrow.', { ...quota });
  }
  return quota;
}

export async function recordClick(userId: string, clicksUsed: number): Promise<void> {
  await db.updateUserData(userId, clicksUsed + 1, today());
}
