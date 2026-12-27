import type { ComparisonChoice, OutfitComparison } from '../domain';
import { database } from './connection';
import { readJson } from './rows';

/** The `version` columns hold strategies. They are older than that word. */
interface ComparisonRow {
  id: string;
  prompt: string;
  left_version: string;
  left_outfits: string;
  right_version: string;
  right_outfits: string;
  choice: ComparisonChoice | null;
  notes: string | null;
  created_at: string;
}

/** Pairs that the user judged in 2026, on a page that is gone. Their notes still teach the generator. Oldest first. */
export async function getOutfitComparisons(userId: string): Promise<OutfitComparison[]> {
  const rows = await database.query<ComparisonRow>(
    'SELECT * FROM outfit_comparisons WHERE user_id = $1 ORDER BY created_at',
    [userId]
  );
  return rows.map(toComparison);
}

function toComparison(row: ComparisonRow): OutfitComparison {
  return {
    id: row.id,
    prompt: row.prompt,
    leftStrategy: row.left_version,
    leftOutfits: readJson<string[][]>(row.left_outfits) ?? [],
    rightStrategy: row.right_version,
    rightOutfits: readJson<string[][]>(row.right_outfits) ?? [],
    choice: row.choice ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}
