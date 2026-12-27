import { isAIConfigured } from '../aiClient';
import * as db from '../database';
import { findMoreMatches } from './listingMatches';
import { log } from '../shared/log';

const MINUTE_MS = 60 * 1000;
const TIME_BETWEEN_SEARCHES_MS = 60 * MINUTE_MS;
/** A deploy restarts the server, so the first search must not wait the full hour. */
const FIRST_SEARCH_AFTER_MS = 5 * MINUTE_MS;

/**
 * Looks for a few listings every hour, so that matches are ready the next time someone opens their
 * wardrobe. What was searched and today's count are in the database, so a restart repeats nothing.
 */
export function startListingSearches(): void {
  setTimeout(() => {
    void searchForOneWardrobe();
    setInterval(() => void searchForOneWardrobe(), TIME_BETWEEN_SEARCHES_MS).unref();
  }, FIRST_SEARCH_AFTER_MS).unref();
}

/** Picks a random wardrobe that still has items to look up, so that a large one does not hold up the others. */
export async function searchForOneWardrobe(): Promise<void> {
  if (!isAIConfigured()) {
    return;
  }
  try {
    const userIds = await db.getUserIdsWithItems();
    for (const userId of shuffled(userIds)) {
      if (await findMoreMatches(userId)) {
        return;
      }
    }
  } catch (error) {
    log.error('Could not look for listings of wardrobe items', error);
  }
}

function shuffled<T>(values: T[]): T[] {
  return values
    .map(value => ({ value, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ value }) => value);
}
