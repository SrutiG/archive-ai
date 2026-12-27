import type { StyleRule } from '../domain';
import { database } from './connection';
import { deleteRow, insertRows, readJson, toJson, updateRow } from './rows';

interface StyleRuleRow {
  id: string;
  text: string;
  never_together: string | null;
  created_at: string;
}

/** Oldest first. */
export async function getStyleRules(userId: string): Promise<StyleRule[]> {
  const rows = await database.query<StyleRuleRow>(
    'SELECT * FROM style_rules WHERE user_id = $1 ORDER BY created_at, id',
    [userId]
  );
  return rows.map(row => ({
    id: row.id,
    text: row.text,
    neverTogether: readJson<[string[], string[]]>(row.never_together) ?? undefined,
    createdAt: row.created_at,
  }));
}

export async function insertStyleRule(userId: string, rule: StyleRule): Promise<void> {
  await insertRows('style_rules', [
    {
      id: rule.id,
      user_id: userId,
      text: rule.text,
      never_together: toJson(rule.neverTogether),
      created_at: rule.createdAt,
    },
  ]);
}

export async function updateStyleRule({ id, text, neverTogether }: StyleRule): Promise<void> {
  await updateRow('style_rules', id, { text, never_together: toJson(neverTogether) });
}

export async function deleteStyleRule(ruleId: string): Promise<void> {
  await deleteRow('style_rules', ruleId);
}
