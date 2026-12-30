import { database } from './connection';
import { deleteRow } from './rows';

export interface UserRow {
  id: string;
  name: string;
  auth_user_id: string | null;
  created_at: string;
}

export interface OutfitUsageRow {
  user_id: string;
  outfit_generation_clicks: number;
  last_click_reset_date: string | null;
  suggestions_dismissed_at: string | null;
  /** This person's own limit on new outfit pictures, set by hand in the database. Null is the usual limit. */
  pictures_per_day: number | null;
  /** This person's own limit on outfit generations, set by hand in the database. Null is the usual limit. */
  outfit_generations_per_day: number | null;
  /** Whether this person can grade what the app made for them, set by hand in the database. */
  can_grade: boolean;
}

const today = () => new Date().toDateString();

export async function getUserById(userId: string): Promise<UserRow | null> {
  const [user] = await database.query<UserRow>('SELECT * FROM users WHERE id = $1', [userId]);
  return user ?? null;
}

export async function getUserByAuthId(authUserId: string): Promise<UserRow | null> {
  const [user] = await database.query<UserRow>('SELECT * FROM users WHERE auth_user_id = $1', [authUserId]);
  return user ?? null;
}

export async function getAllUsers(): Promise<UserRow[]> {
  return database.query<UserRow>('SELECT * FROM users ORDER BY created_at');
}

export async function createUser(id: string, name: string, createdAt: string) {
  await database.transaction(async transaction => {
    await transaction.query('INSERT INTO users (id, name, created_at) VALUES ($1, $2, $3)', [id, name, createdAt]);
    await transaction.query('INSERT INTO user_data (user_id, last_click_reset_date) VALUES ($1, $2)', [id, today()]);
  });
  return { id, name, createdAt };
}

export async function renameUser(userId: string, name: string): Promise<void> {
  await database.query('UPDATE users SET name = $1 WHERE id = $2', [name, userId]);
}

/** Creates the app user for a login. If a parallel request already did, returns that one. */
export async function createUserForAuth(
  id: string,
  authUserId: string,
  name: string,
  createdAt: string
): Promise<UserRow> {
  await database.query(
    `INSERT INTO users (id, auth_user_id, name, created_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (auth_user_id) DO NOTHING`,
    [id, authUserId, name, createdAt]
  );
  const [user] = await database.query<UserRow>('SELECT * FROM users WHERE auth_user_id = $1', [authUserId]);
  return user;
}

/** Moves a login to an existing user, detaching it from any user it was attached to before. */
export async function linkUserToAuth(userId: string, authUserId: string): Promise<void> {
  await database.transaction(async transaction => {
    await transaction.query('UPDATE users SET auth_user_id = NULL WHERE auth_user_id = $1', [authUserId]);
    const linked = await transaction.query('UPDATE users SET auth_user_id = $1 WHERE id = $2 RETURNING id', [
      authUserId,
      userId,
    ]);
    if (linked.length === 0) {
      throw new Error(`No user with id ${userId}`);
    }
  });
}

/** Also deletes everything that belongs to the user, through the foreign keys. */
export async function deleteUser(userId: string): Promise<void> {
  await deleteRow('users', userId);
}

export async function getUserData(userId: string): Promise<OutfitUsageRow> {
  const find = () => database.query<OutfitUsageRow>('SELECT * FROM user_data WHERE user_id = $1', [userId]);
  const [existing] = await find();
  if (existing) {
    return existing;
  }
  await database.query(
    'INSERT INTO user_data (user_id, last_click_reset_date) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
    [userId, today()]
  );
  const [created] = await find();
  return created;
}

export async function updateUserData(userId: string, clicks: number, resetDate: string): Promise<void> {
  await database.query(
    'UPDATE user_data SET outfit_generation_clicks = $1, last_click_reset_date = $2 WHERE user_id = $3',
    [clicks, resetDate, userId]
  );
}

export async function resetAllUserClicks(resetDate: string): Promise<void> {
  await database.query('UPDATE user_data SET outfit_generation_clicks = 0, last_click_reset_date = $1', [resetDate]);
}
