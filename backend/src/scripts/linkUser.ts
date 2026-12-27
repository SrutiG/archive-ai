/**
 * Attaches a real login to a user from before logins existed, so they keep their wardrobe.
 *
 *   npm run link-user                                      list users and whether they are linked
 *   npm run link-user -- --user <id> --email <email>       link a user to the login with this email
 *
 * The person has to sign up and confirm their email first. Add --force if they already added things
 * to the empty wardrobe they got when they signed in; those stay in the database, but unlinked.
 */
import { parseArgs } from 'util';
import dotenv from 'dotenv';
import { createClient, type User } from '@supabase/supabase-js';
import * as db from '../database';

dotenv.config();

const PAGE_SIZE = 200;

async function findLogin(email: string): Promise<User> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  }
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const wanted = email.trim().toLowerCase();

  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) {
      throw error;
    }
    const match = data.users.find(user => user.email?.toLowerCase() === wanted);
    if (match) {
      if (!match.email_confirmed_at) {
        throw new Error(`${email} has signed up but has not confirmed the email yet`);
      }
      return match;
    }
    if (data.users.length < PAGE_SIZE) {
      throw new Error(`No login found for ${email}. Ask them to sign up first.`);
    }
  }
}

async function hasData(userId: string): Promise<boolean> {
  const [items, outfits, feedback, profile] = await Promise.all([
    db.getItemsByUser(userId),
    db.getAllUserOutfits(userId),
    db.getFeedback(userId),
    db.getProfile(userId),
  ]);
  return items.length + outfits.length + feedback.length > 0 || !!profile;
}

async function listUsers() {
  for (const user of await db.getAllUsers()) {
    const items = await db.getItemsByUser(user.id);
    console.log(`${user.id}  ${user.name}  ${items.length} items  ${user.auth_user_id ? 'linked' : 'not linked'}`);
  }
}

async function main() {
  const { values } = parseArgs({
    options: { user: { type: 'string' }, email: { type: 'string' }, force: { type: 'boolean' } },
  });
  await db.initializeSchema();

  if (!values.user && !values.email) {
    return listUsers();
  }
  if (!values.user || !values.email) {
    throw new Error('Give both --user and --email');
  }

  const target = await db.getUserById(values.user);
  if (!target) {
    throw new Error(`No user with id ${values.user}`);
  }
  const login = await findLogin(values.email);
  if (target.auth_user_id === login.id) {
    console.log('Already linked, nothing to do');
    return;
  }
  if (target.auth_user_id) {
    throw new Error(`${target.name} is already linked to a different login`);
  }
  const current = await db.getUserByAuthId(login.id);
  if (current && !values.force && (await hasData(current.id))) {
    throw new Error(`${values.email} already has data as "${current.name}" (${current.id}). Add --force to switch anyway.`);
  }

  await db.linkUserToAuth(target.id, login.id);
  console.log(`${values.email} now opens ${target.name}'s wardrobe`);
}

main()
  .catch(error => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.closeDatabase());
