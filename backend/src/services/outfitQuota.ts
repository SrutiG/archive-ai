import * as db from '../database';
import { RequestError } from '../shared/requestError';

export const MAX_CLICKS_PER_DAY = 10;

const today = (): string => new Date().toDateString();

/** Outfit generations used today. The stored count is reset by the first read of a new day. */
export async function getClicksUsed(userId: string): Promise<number> {
  const record = await db.getUserData(userId);
  if (record.last_click_reset_date !== today()) {
    await db.updateUserData(userId, 0, today());
    return 0;
  }
  return record.outfit_generation_clicks;
}

export async function requireClicksLeft(userId: string): Promise<number> {
  const clicksUsed = await getClicksUsed(userId);
  if (clicksUsed >= MAX_CLICKS_PER_DAY) {
    throw new RequestError(429, 'Daily limit reached. Please try again tomorrow.', {
      clicksUsed,
      maxClicks: MAX_CLICKS_PER_DAY,
    });
  }
  return clicksUsed;
}

export async function recordClick(userId: string, clicksUsed: number): Promise<void> {
  await db.updateUserData(userId, clicksUsed + 1, today());
}
