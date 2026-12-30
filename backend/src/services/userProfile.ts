import * as db from '../database';
import type { UserProfile } from '../domain';
import { parseText } from '../shared/formFields';
import { log } from '../shared/log';
import { RequestError } from '../shared/requestError';
import { findCity } from './weather';

const NUMBER_FIELDS = ['height', 'weight', 'waist', 'chest', 'hips', 'inseam'] as const;
const LIST_FIELDS = ['brands', 'favoriteStyles', 'favoriteColors', 'comfortNeeds', 'hairNotes'] as const;
const OTHER_FIELDS = [
  'heightUnit',
  'weightUnit',
  'bodyShape',
  'measurementsUnit',
  'stylePreferences',
  'usualBoldness',
  'shopSection',
  'preferredFit',
  'bodyTemperature',
  'shoeSize',
  'hairColor',
  'hairTexture',
  'hairLength',
  'hairTime',
  'visualizeOn',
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

  const saved = await getUserProfile(userId);
  if (form.city !== undefined) {
    const city = parseText(form.city);
    await checkCity(city, saved.city);
    changes.city = city || undefined;
  }

  const profile = { ...DEFAULT_UNITS, ...withoutUndefined(saved), ...changes };
  await db.upsertProfile(userId, profile);
  return profile;
}

/** Refuses a city that has no weather, because the user would never find out why it is missing. */
async function checkCity(city: string, savedCity: string | undefined): Promise<void> {
  if (!city || city === savedCity) {
    return;
  }
  const isKnown = await findCity(city).catch(error => {
    log.warn('Could not check a city, so it was saved as typed', error);
    return true;
  });
  if (!isKnown) {
    throw new RequestError(400, "We couldn't find that city. Try adding a state or country, such as Portland, Maine.");
  }
}

/** The database returns unset fields as undefined, which would overwrite the defaults. */
const withoutUndefined = (profile: UserProfile): UserProfile =>
  Object.fromEntries(Object.entries(profile).filter(([, value]) => value !== undefined));
