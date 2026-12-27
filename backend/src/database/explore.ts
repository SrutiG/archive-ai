import type { ExploreSuggestion } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface SuggestionRow {
  id: string;
  title: string;
  category: string;
  description: string | null;
  brand: string | null;
  link: string | null;
  image_url: string | null;
  pairs_well_with: string | null;
  created_at: string;
}

export async function getExploreSuggestions(userId: string): Promise<ExploreSuggestion[]> {
  const rows = await database.query<SuggestionRow>(
    'SELECT * FROM explore_suggestions WHERE user_id = $1 ORDER BY created_at DESC',
    [userId]
  );
  return rows.map(row => ({
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description ?? '',
    brand: row.brand || undefined,
    link: row.link || undefined,
    imageUrl: row.image_url || undefined,
    pairsWellWith: readList(row.pairs_well_with),
    createdAt: row.created_at,
  }));
}

export async function insertExploreSuggestion(userId: string, suggestion: ExploreSuggestion): Promise<void> {
  await insertRows('explore_suggestions', [
    {
      id: suggestion.id,
      user_id: userId,
      title: suggestion.title,
      category: suggestion.category,
      description: suggestion.description,
      brand: suggestion.brand,
      link: suggestion.link,
      image_url: suggestion.imageUrl,
      pairs_well_with: toJson(suggestion.pairsWellWith),
      created_at: suggestion.createdAt,
    },
  ]);
}

export async function deleteExploreSuggestions(userId: string): Promise<void> {
  await database.query('DELETE FROM explore_suggestions WHERE user_id = $1', [userId]);
}

/** The day the user's suggestions were last made. */
export async function getExploreUpdate(userId: string): Promise<string | null> {
  const [row] = await database.query<{ last_update: string | null }>(
    'SELECT last_update FROM explore_updates WHERE user_id = $1',
    [userId]
  );
  return row?.last_update || null;
}

export async function upsertExploreUpdate(userId: string, lastUpdate: string): Promise<void> {
  await insertRows('explore_updates', [{ user_id: userId, last_update: lastUpdate }], { replaceOn: 'user_id' });
}
