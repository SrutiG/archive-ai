import type { ComparisonChoice, OutfitComparison } from '../domain';
import { database } from './connection';
import { insertRows, readJson, toJson, updateRow } from './rows';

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

/** Oldest first. */
export async function getOutfitComparisons(userId: string): Promise<OutfitComparison[]> {
  const rows = await database.query<ComparisonRow>(
    'SELECT * FROM outfit_comparisons WHERE user_id = $1 ORDER BY created_at',
    [userId]
  );
  return rows.map(toComparison);
}

export async function insertOutfitComparison(userId: string, comparison: OutfitComparison): Promise<void> {
  await insertRows('outfit_comparisons', [
    {
      id: comparison.id,
      user_id: userId,
      prompt: comparison.prompt,
      left_version: comparison.leftStrategy,
      left_outfits: toJson(comparison.leftOutfits),
      right_version: comparison.rightStrategy,
      right_outfits: toJson(comparison.rightOutfits),
      created_at: comparison.createdAt,
    },
  ]);
}

export async function updateComparisonChoice(id: string, choice: ComparisonChoice, notes: string): Promise<void> {
  await updateRow('outfit_comparisons', id, { choice, notes: notes || null });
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
