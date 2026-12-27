import type { UserProfile } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface ProfileRow {
  height: number | null;
  weight: number | null;
  height_unit: UserProfile['heightUnit'] | null;
  weight_unit: UserProfile['weightUnit'] | null;
  style_preferences: string | null;
  favorite_brands: string | null;
  // NUMERIC columns arrive as strings
  waist: string | null;
  chest: string | null;
  hips: string | null;
  inseam: string | null;
  shoe_size: string | null;
  measurements_unit: UserProfile['measurementsUnit'] | null;
  hair_color: string | null;
  hair_texture: string | null;
  skin_color: string | null;
  skin_undertone: string | null;
}

const readNumber = (value: string | null) => (value === null ? undefined : Number(value));

export async function getProfile(userId: string): Promise<UserProfile | null> {
  const [row] = await database.query<ProfileRow>('SELECT * FROM user_profiles WHERE user_id = $1', [userId]);
  if (!row) {
    return null;
  }
  return {
    height: row.height ?? undefined,
    weight: row.weight ?? undefined,
    heightUnit: row.height_unit ?? undefined,
    weightUnit: row.weight_unit ?? undefined,
    stylePreferences: row.style_preferences ?? undefined,
    brands: row.favorite_brands ? readList(row.favorite_brands) : undefined,
    waist: readNumber(row.waist),
    chest: readNumber(row.chest),
    hips: readNumber(row.hips),
    inseam: readNumber(row.inseam),
    shoeSize: row.shoe_size ?? undefined,
    measurementsUnit: row.measurements_unit ?? undefined,
    hairColor: row.hair_color ?? undefined,
    hairTexture: row.hair_texture ?? undefined,
    skinColor: row.skin_color ?? undefined,
    skinUndertone: row.skin_undertone ?? undefined,
  };
}

/** Replaces the whole profile, so a field that is missing is cleared. */
export async function upsertProfile(userId: string, profile: UserProfile): Promise<void> {
  const row = {
    user_id: userId,
    height: profile.height,
    weight: profile.weight,
    height_unit: profile.heightUnit,
    weight_unit: profile.weightUnit,
    style_preferences: profile.stylePreferences,
    favorite_brands: toJson(profile.brands),
    waist: profile.waist,
    chest: profile.chest,
    hips: profile.hips,
    inseam: profile.inseam,
    shoe_size: profile.shoeSize,
    measurements_unit: profile.measurementsUnit,
    hair_color: profile.hairColor,
    hair_texture: profile.hairTexture,
    skin_color: profile.skinColor,
    skin_undertone: profile.skinUndertone,
  };
  await insertRows('user_profiles', [row], { replaceOn: 'user_id' });
}
