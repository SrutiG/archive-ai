import { database } from './connection';
import { getUserData } from './users';

/** The kinds of pieces that the user said they don't own. */
export async function getNotOwnedKinds(userId: string): Promise<Set<string>> {
  const rows = await database.query<{ kind: string }>('SELECT kind FROM not_owned_pieces WHERE user_id = $1', [userId]);
  return new Set(rows.map(row => row.kind));
}

export async function saveNotOwnedKind(userId: string, kind: string): Promise<void> {
  await database.query('INSERT INTO not_owned_pieces (user_id, kind) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, kind]);
}

export async function deleteNotOwnedKind(userId: string, kind: string): Promise<void> {
  await database.query('DELETE FROM not_owned_pieces WHERE user_id = $1 AND kind = $2', [userId, kind]);
}

export async function getSuggestionsDismissedAt(userId: string): Promise<string | null> {
  return (await getUserData(userId)).suggestions_dismissed_at;
}

/** A null brings the suggestions back. */
export async function setSuggestionsDismissedAt(userId: string, dismissedAt: string | null): Promise<void> {
  await getUserData(userId); // creates the row for a new user
  await database.query('UPDATE user_data SET suggestions_dismissed_at = $1 WHERE user_id = $2', [dismissedAt, userId]);
}
