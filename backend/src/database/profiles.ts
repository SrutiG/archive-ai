import type { UserProfile } from '../domain';
import { database } from './connection';
import { insertRows, readList, toJson } from './rows';

interface ProfileRow {
  height: number | null;
  weight: number | null;
  height_unit: UserProfile['heightUnit'] | null;
  weight_unit: UserProfile['weightUnit'] | null;
  body_shape: string | null;
  style_preferences: string | null;
  favorite_brands: string | null;
  usual_boldness: string | null;
  shop_section: UserProfile['shopSection'] | null;
  favorite_styles: string | null;
  preferred_fit: string | null;
  favorite_colors: string | null;
  comfort_needs: string | null;
  body_temperature: string | null;
  // NUMERIC columns arrive as strings
  waist: string | null;
  chest: string | null;
  hips: string | null;
  inseam: string | null;
  shoe_size: string | null;
  city: string | null;
  measurements_unit: UserProfile['measurementsUnit'] | null;
  hair_color: string | null;
  hair_texture: string | null;
  hair_length: string | null;
  hair_time: string | null;
  hair_notes: string | null;
  visualize_on: UserProfile['visualizeOn'] | null;
  skin_color: string | null;
  skin_undertone: string | null;
}

const readOptionalList = (value: string | null) => (value ? readList(value) : undefined);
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
    bodyShape: row.body_shape ?? undefined,
    stylePreferences: row.style_preferences ?? undefined,
    brands: readOptionalList(row.favorite_brands),
    usualBoldness: row.usual_boldness ?? undefined,
    shopSection: row.shop_section ?? undefined,
    favoriteStyles: readOptionalList(row.favorite_styles),
    preferredFit: row.preferred_fit ?? undefined,
    favoriteColors: readOptionalList(row.favorite_colors),
    comfortNeeds: readOptionalList(row.comfort_needs),
    bodyTemperature: row.body_temperature ?? undefined,
    waist: readNumber(row.waist),
    chest: readNumber(row.chest),
    hips: readNumber(row.hips),
    inseam: readNumber(row.inseam),
    shoeSize: row.shoe_size ?? undefined,
    city: row.city ?? undefined,
    measurementsUnit: row.measurements_unit ?? undefined,
    hairColor: row.hair_color ?? undefined,
    hairTexture: row.hair_texture ?? undefined,
    hairLength: row.hair_length ?? undefined,
    hairTime: row.hair_time ?? undefined,
    hairNotes: readOptionalList(row.hair_notes),
    visualizeOn: row.visualize_on ?? undefined,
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
    body_shape: profile.bodyShape,
    style_preferences: profile.stylePreferences,
    favorite_brands: toJson(profile.brands),
    usual_boldness: profile.usualBoldness,
    shop_section: profile.shopSection,
    favorite_styles: toJson(profile.favoriteStyles),
    preferred_fit: profile.preferredFit,
    favorite_colors: toJson(profile.favoriteColors),
    comfort_needs: toJson(profile.comfortNeeds),
    body_temperature: profile.bodyTemperature,
    waist: profile.waist,
    chest: profile.chest,
    hips: profile.hips,
    inseam: profile.inseam,
    shoe_size: profile.shoeSize,
    city: profile.city,
    measurements_unit: profile.measurementsUnit,
    hair_color: profile.hairColor,
    hair_texture: profile.hairTexture,
    hair_length: profile.hairLength,
    hair_time: profile.hairTime,
    hair_notes: toJson(profile.hairNotes),
    visualize_on: profile.visualizeOn,
    skin_color: profile.skinColor,
    skin_undertone: profile.skinUndertone,
  };
  await insertRows('user_profiles', [row], { replaceOn: 'user_id' });
}
