import * as db from '../database';
import type { UserProfile } from '../domain';

const NUMBER_FIELDS = ['height', 'weight', 'waist', 'chest', 'hips', 'inseam'] as const;
const LIST_FIELDS = ['brands', 'favoriteStyles', 'favoriteColors', 'comfortNeeds'] as const;
const OTHER_FIELDS = [
  'heightUnit',
  'weightUnit',
  'measurementsUnit',
  'stylePreferences',
  'usualBoldness',
  'preferredFit',
  'bodyTemperature',
  'shoeSize',
  'hairColor',
  'hairTexture',
  'skinColor',
  'skinUndertone',
] as const;
const DEFAULT_UNITS: UserProfile = { heightUnit: 'inches', weightUnit: 'lbs', measurementsUnit: 'inches' };

export async function getUserProfile(userId: string): Promise<UserProfile> {
  return (await db.getProfile(userId)) ?? {};
}

/** Changes only the fields that were sent. A null clears its field. */
export async function updateUserProfile(userId: string, form: Record<string, any>): Promise<UserProfile> {
  const changes: Record<string, unknown> = {};
  for (const field of NUMBER_FIELDS) {
    if (form[field] !== undefined) {
      changes[field] = form[field] === null ? undefined : Number(form[field]);
    }
  }
  for (const field of OTHER_FIELDS) {
    if (form[field] !== undefined) {
      changes[field] = form[field] ?? undefined;
    }
  }
  for (const field of LIST_FIELDS) {
    if (form[field] !== undefined) {
      changes[field] = Array.isArray(form[field]) ? form[field] : undefined;
    }
  }

  const profile = { ...DEFAULT_UNITS, ...withoutUndefined(await getUserProfile(userId)), ...changes };
  await db.upsertProfile(userId, profile);
  return profile;
}

/** The database returns unset fields as undefined, which would overwrite the defaults. */
const withoutUndefined = (profile: UserProfile): UserProfile =>
  Object.fromEntries(Object.entries(profile).filter(([, value]) => value !== undefined));
