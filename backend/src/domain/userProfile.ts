export interface UserProfile {
  height?: number; // in inches or cm
  weight?: number; // in lbs or kg
  heightUnit?: 'inches' | 'cm';
  weightUnit?: 'lbs' | 'kg';
  stylePreferences?: string; // Personal style preferences description
  brands?: string[]; // Array of favorite brands
  // Additional measurements
  waist?: number;
  chest?: number;
  hips?: number;
  inseam?: number;
  shoeSize?: string;
  measurementsUnit?: 'inches' | 'cm';
  // Appearance details (optional, helps with outfit generation)
  hairColor?: string;
  hairTexture?: string;
  skinColor?: string;
  skinUndertone?: string;
}

export const describeSkin = ({ skinColor, skinUndertone }: UserProfile): string | undefined =>
  [skinColor, skinUndertone && `${skinUndertone.toLowerCase()} undertone`].filter(Boolean).join(', ') || undefined;
