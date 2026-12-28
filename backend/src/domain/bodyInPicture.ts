import type { UserProfile } from './userProfile';

/** What a picture shows of the person's body. A field is missing when the profile does not say. */
export interface BodyInPicture {
  heightInInches?: number;
  /** Rounded, so that a pound or two does not make every picture out of date. */
  weightInPounds?: number;
  chestInInches?: number;
  waistInInches?: number;
  hipsInInches?: number;
  inseamInInches?: number;
  shape?: string;
}

const CM_PER_INCH = 2.54;
const POUNDS_PER_KG = 2.205;
const WEIGHT_STEP = 10;

const toInches = (length: number | undefined, unit: 'inches' | 'cm' | undefined): number | undefined =>
  length ? Math.round(unit === 'cm' ? length / CM_PER_INCH : length) : undefined;

export function bodyInPicture(profile: UserProfile): BodyInPicture {
  const { weight, weightUnit, bodyShape, measurementsUnit } = profile;
  const pounds = weight && (weightUnit === 'kg' ? weight * POUNDS_PER_KG : weight);
  return {
    heightInInches: toInches(profile.height, profile.heightUnit),
    weightInPounds: pounds ? Math.round(pounds / WEIGHT_STEP) * WEIGHT_STEP : undefined,
    chestInInches: toInches(profile.chest, measurementsUnit),
    waistInInches: toInches(profile.waist, measurementsUnit),
    hipsInInches: toInches(profile.hips, measurementsUnit),
    inseamInInches: toInches(profile.inseam, measurementsUnit),
    shape: bodyShape?.trim() || undefined,
  };
}

/** Such as "5 feet 4 inches tall, about 150 lb, waist 30 inches around, fairly straight". Empty when nothing is known. */
export function describeBody(body: BodyInPicture): string {
  const { heightInInches, weightInPounds, chestInInches, waistInInches, hipsInInches, inseamInInches, shape } = body;
  return [
    heightInInches && `${Math.floor(heightInInches / 12)} feet ${heightInInches % 12} inches tall`,
    weightInPounds && `about ${weightInPounds} lb`,
    chestInInches && `chest ${chestInInches} inches around`,
    waistInInches && `waist ${waistInInches} inches around`,
    hipsInInches && `hips ${hipsInInches} inches around`,
    inseamInInches && `inseam ${inseamInInches} inches`,
    shape && shape.charAt(0).toLowerCase() + shape.slice(1),
  ]
    .filter(Boolean)
    .join(', ');
}
