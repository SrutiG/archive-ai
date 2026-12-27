import type { ComparisonChoice, GeneratorVersion, OutfitComparison } from '../domain';
import { database } from './connection';
import { insertRows, readJson, toJson, updateRow } from './rows';

interface ComparisonRow {
  id: string;
  prompt: string;
  left_version: GeneratorVersion;
  left_outfits: string;
  right_version: GeneratorVersion;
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
      left_version: comparison.leftVersion,
      left_outfits: toJson(comparison.leftOutfits),
      right_version: comparison.rightVersion,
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
    leftVersion: row.left_version,
    leftOutfits: readJson<string[][]>(row.left_outfits) ?? [],
    rightVersion: row.right_version,
    rightOutfits: readJson<string[][]>(row.right_outfits) ?? [],
    choice: row.choice ?? undefined,
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}
