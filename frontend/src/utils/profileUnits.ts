import type { UserProfile } from '../App';

export type UnitSystem = 'us' | 'metric';

const CM_PER_INCH = 2.54;
const LBS_PER_KG = 2.20462;

const LENGTH_UNIT = { us: 'inches', metric: 'cm' } as const;
const WEIGHT_UNIT = { us: 'lbs', metric: 'kg' } as const;

/** Whole numbers, because that is how the database keeps them. */
const WHOLE_NUMBERS = ['height', 'weight'] as const;
const BODY_LENGTHS = ['waist', 'chest', 'hips', 'inseam'] as const;

export const unitSystemOf = ({ heightUnit }: UserProfile): UnitSystem => (heightUnit === 'cm' ? 'metric' : 'us');

const convertLength = (value: number | undefined, from: string = 'inches', to: string): number | undefined => {
  if (value === undefined || from === to) return value;
  return to === 'cm' ? value * CM_PER_INCH : value / CM_PER_INCH;
};

const convertWeight = (value: number | undefined, from: string = 'lbs', to: string): number | undefined => {
  if (value === undefined || from === to) return value;
  return to === 'kg' ? value / LBS_PER_KG : value * LBS_PER_KG;
};

/** Converts every measurement. The numbers are not rounded, so that switching there and back changes nothing. */
export function inUnits(profile: UserProfile, system: UnitSystem): UserProfile {
  const lengthUnit = LENGTH_UNIT[system];
  const weightUnit = WEIGHT_UNIT[system];
  const converted: UserProfile = {
    ...profile,
    height: convertLength(profile.height, profile.heightUnit, lengthUnit),
    weight: convertWeight(profile.weight, profile.weightUnit, weightUnit),
    heightUnit: lengthUnit,
    weightUnit,
    measurementsUnit: lengthUnit,
  };
  for (const field of BODY_LENGTHS) {
    converted[field] = convertLength(profile[field], profile.measurementsUnit, lengthUnit);
  }
  return converted;
}

export const roundTo = (value: number, decimals: number): number => Number(value.toFixed(decimals));

export function roundMeasurements(profile: UserProfile): UserProfile {
  const rounded = { ...profile };
  for (const field of WHOLE_NUMBERS) {
    const value = profile[field];
    rounded[field] = value === undefined ? undefined : roundTo(value, 0);
  }
  for (const field of BODY_LENGTHS) {
    const value = profile[field];
    rounded[field] = value === undefined ? undefined : roundTo(value, 1);
  }
  return rounded;
}

/** The measurements with their units. They are saved together, because a number means nothing in the wrong unit. */
export function measurementsOf(profile: UserProfile): Partial<UserProfile> {
  const { height, weight, waist, chest, hips, inseam, heightUnit, weightUnit, measurementsUnit } = profile;
  return { height, weight, waist, chest, hips, inseam, heightUnit, weightUnit, measurementsUnit };
}

export const isMeasurement = (field: string): boolean =>
  [...WHOLE_NUMBERS, ...BODY_LENGTHS].some(measurement => measurement === field);
