import type { ShopSection } from './shopSection';

/** Who wears the outfit in a picture. */
export type Figure = 'plain-mannequin' | 'mannequin' | 'me';

export interface UserProfile {
  height?: number; // in inches or cm
  weight?: number; // in lbs or kg
  heightUnit?: 'inches' | 'cm';
  weightUnit?: 'lbs' | 'kg';
  stylePreferences?: string; // Personal style preferences description
  brands?: string[]; // Array of favorite brands
  city?: string; // For the weather. Never an address
  // What the user picked about their taste. The lists can end with something they typed.
  usualBoldness?: string; // Where the outfit form starts
  shopSection?: ShopSection; // Decides what shop search returns
  favoriteStyles?: string[];
  preferredFit?: string;
  favoriteColors?: string[];
  comfortNeeds?: string[];
  bodyTemperature?: string; // Runs cold, average or hot
  bodyShape?: string; // One of the profile's choices, or something they typed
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
  hairLength?: string;
  hairTime?: string; // How long they want to spend on it
  hairNotes?: string[]; // What a hair tip has to work with. Can end with something they typed
  visualizeOn?: Figure; // The mannequin that looks like them when it is empty
  skinColor?: string;
  skinUndertone?: string;
}

/** Picked on the profile by people who get outfits without shoes. */
const NO_SHOES = 'No shoes in my outfits';

export const wearsShoes = ({ comfortNeeds }: UserProfile): boolean => !comfortNeeds?.includes(NO_SHOES);

export const describeSkin = ({ skinColor, skinUndertone }: UserProfile): string | undefined =>
  [skinColor, skinUndertone && `${skinUndertone.toLowerCase()} undertone`].filter(Boolean).join(', ') || undefined;

/** The profile's choices say it in a word, which is too vague to draw. */
const HAIR_LENGTH_MEANINGS: Record<string, string> = {
  'Very short': 'very short, cropped close to the head with the ears and neck bare',
  Long: 'long, down to the chest',
  'Very long': 'very long, down to the waist',
};

/** Such as "dark brown, curly (type 3B), shoulder length". */
export function describeHair({ hairColor, hairTexture, hairLength }: UserProfile): string | undefined {
  const texture = hairTexture?.toLowerCase().replace(/(?: -)? (\d[abc])$/, (_, type: string) => ` (type ${type.toUpperCase()})`);
  const length = hairLength && (HAIR_LENGTH_MEANINGS[hairLength] ?? hairLength.toLowerCase());
  return [hairColor?.toLowerCase(), texture, length].filter(Boolean).join(', ') || undefined;
}

const FIT_MEANINGS: Record<string, string> = {
  Closer: 'close to the body',
  'A mix': 'a mix of close and loose pieces',
  Looser: 'loose',
};

const BODY_TEMPERATURE_MEANINGS: Record<string, string> = {
  Cold: 'Gets cold easily, so dress them a little warmer than the temperature suggests',
  Hot: 'Gets hot easily, so dress them a little lighter than the temperature suggests',
};

export const onlyLikesBlack = ({ favoriteColors = [] }: UserProfile): boolean =>
  favoriteColors.length > 0 && favoriteColors.every(color => color === 'All black');

/** The user's picks, a line each. Without the usual boldness, because that is already part of each request. */
export function describeTastePicks(profile: UserProfile): string[] {
  const { favoriteStyles, brands, preferredFit, favoriteColors, comfortNeeds, bodyTemperature } = profile;
  const lines = [
    favoriteStyles?.length && `Styles: ${favoriteStyles.join(', ')}`,
    brands?.length && `Favorite brands: ${brands.join(', ')}`,
    preferredFit && FIT_MEANINGS[preferredFit] && `Fit: ${FIT_MEANINGS[preferredFit]}`,
    favoriteColors?.length && `Colors they like to wear: ${favoriteColors.join(', ')}`,
    comfortNeeds?.length && `Comfortable for them: ${comfortNeeds.join(', ')}`,
    bodyTemperature && BODY_TEMPERATURE_MEANINGS[bodyTemperature],
  ];
  return lines.filter((line): line is string => Boolean(line));
}
