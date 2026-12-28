import type { UserProfile } from './userProfile';

/** What a picture shows of the person's body. A field is missing when the profile does not say. */
export interface BodyInPicture {
  heightInInches?: number;
  /** Rounded, so that a pound or two does not make every picture out of date. */
  weightInPounds?: number;
  shape?: string;
}

const CM_PER_INCH = 2.54;
const POUNDS_PER_KG = 2.205;
const WEIGHT_STEP = 10;

export function bodyInPicture({ height, heightUnit, weight, weightUnit, bodyShape }: UserProfile): BodyInPicture {
  const pounds = weight && (weightUnit === 'kg' ? weight * POUNDS_PER_KG : weight);
  return {
    heightInInches: height ? Math.round(heightUnit === 'cm' ? height / CM_PER_INCH : height) : undefined,
    weightInPounds: pounds ? Math.round(pounds / WEIGHT_STEP) * WEIGHT_STEP : undefined,
    shape: bodyShape?.trim() || undefined,
  };
}

/** Such as "5 feet 4 inches tall, about 150 lb, fairly straight". Empty when nothing is known. */
export function describeBody({ heightInInches, weightInPounds, shape }: BodyInPicture): string {
  return [
    heightInInches && `${Math.floor(heightInInches / 12)} feet ${heightInInches % 12} inches tall`,
    weightInPounds && `about ${weightInPounds} lb`,
    shape && shape.charAt(0).toLowerCase() + shape.slice(1),
  ]
    .filter(Boolean)
    .join(', ');
}
