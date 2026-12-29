import fs from 'fs';
import path from 'path';
import * as db from '../../database';
import type { OutfitFeedback, WardrobeItem } from '../../domain';
import { hasSameClothes } from '../../domain/outfitChecks';
import { insertRows } from '../../database/rows';
import type { Taste } from './grader';

/** Database rows by table, without the user's id. Null for a table where the user has none. */
type Snapshot = Record<string, Array<Record<string, unknown>> | null>;

export const BENCH_USER = 'bench-user';

/** Puts a copy of one user's wardrobe in a database in memory, so that nothing here can reach the live one. */
export async function loadSnapshot(folder: string): Promise<void> {
  process.env.DATABASE_URL = '';
  process.env.LOCAL_DATABASE_PATH = 'memory://';
  const snapshot: Snapshot = JSON.parse(fs.readFileSync(path.join(folder, 'snapshot.json'), 'utf8'));

  await db.initializeSchema();
  await db.createUser(BENCH_USER, 'Bench', new Date().toISOString());
  for (const [table, rows] of Object.entries(snapshot)) {
    for (const row of rows ?? []) {
      await insertRows(table, [{ ...row, user_id: BENCH_USER }]);
    }
  }
}

/** Everything the grader may read about the user in the snapshot. */
export const loadTaste = async (): Promise<Taste> => ({
  stylePreferences: (await db.getProfile(BENCH_USER))?.stylePreferences,
  feedback: await db.getFeedback(BENCH_USER),
  comparisons: await db.getOutfitComparisons(BENCH_USER),
});

/** Leaves out items that the user has deleted since. */
export const findItems = (ids: string[], wardrobe: WardrobeItem[]): WardrobeItem[] =>
  ids.flatMap(id => wardrobe.find(item => item.id === id) ?? []);

/** The outfits that they turned down, with the clothes they still own. Not the ones they liked for another plan. */
export function findDisliked(feedback: OutfitFeedback[], wardrobe: WardrobeItem[]): WardrobeItem[][] {
  const rated = (rating: OutfitFeedback['type']) =>
    feedback
      .filter(({ type }) => type === rating)
      .map(({ itemIds }) => findItems(itemIds, wardrobe))
      .filter(items => items.length > 0);
  const liked = rated('like');
  return rated('dislike').filter(items => !liked.some(other => hasSameClothes(items, other)));
}
