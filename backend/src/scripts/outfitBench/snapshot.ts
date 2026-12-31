import fs from 'fs';
import path from 'path';
import * as db from '../../database';
import type { OutfitFeedback, WardrobeItem } from '../../domain';
import { hasSameClothes } from '../../domain/outfitChecks';
import { insertRows } from '../../database/rows';
import type { IdeaRating, Judgment, PersonalStyle } from './grader';
import type { PersonalCheck } from './personalChecks';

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

/** A list that not every folder has. */
function readList<Entry>(folder: string, name: string): Entry[] {
  const file = path.join(folder, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
}

/** Empty for a person whose rules nobody wrote out for code. */
export const loadPersonalChecks = (folder: string): PersonalCheck[] => readList(folder, 'personal-checks.json');

/** Judgments from outside the app, such as from a round where they said what is wrong with each outfit. See README.md. */
const EXTRA_JUDGMENTS = 'judgments.json';
type SavedJudgment = Omit<Judgment, 'items'> & { itemIds: string[] };
/** An outfit that has lost more pieces than this is no longer the one that they judged. */
const MAX_PIECES_LOST = 1;

/** Everything the grader may read about the user in the snapshot. */
export async function loadPersonalStyle(folder: string): Promise<PersonalStyle> {
  const wardrobe = await db.getItemsByUser(BENCH_USER);
  const feedback = await db.getFeedback(BENCH_USER);
  const ratings = feedback.map(({ prompt, itemIds, outfit, type, feedback: reason }): SavedJudgment => ({
    prompt,
    // Old feedback only points to the saved outfit
    itemIds: itemIds.length > 0 ? itemIds : outfit?.itemIds ?? [],
    verdict: type === 'like' ? 'pass' : 'fail',
    reason,
  }));
  const extra = readList<SavedJudgment>(folder, EXTRA_JUDGMENTS);
  return {
    stylePreferences: (await db.getProfile(BENCH_USER))?.stylePreferences,
    styleRules: (await db.getStyleRules(BENCH_USER)).map(({ text }) => text),
    ideaRatings: readList<IdeaRating>(folder, 'idea-ratings.json'),
    judgments: [...ratings, ...extra].flatMap(({ itemIds, ...judgment }) => {
      const items = findItems(itemIds, wardrobe);
      return items.length > 0 && items.length >= itemIds.length - MAX_PIECES_LOST ? [{ ...judgment, items }] : [];
    }),
  };
}

/** Leaves out items that the user has deleted since. */
const findItems = (ids: string[], wardrobe: WardrobeItem[]): WardrobeItem[] =>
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
