import type { UserProfile } from '../App';

export interface Choice {
  value: string;
  /** A CSS background that shows the color. */
  swatch?: string;
}

const HAIR_COLORS: Choice[] = [
  { value: 'Black', swatch: '#1b1714' },
  { value: 'Dark brown', swatch: '#3b2618' },
  { value: 'Brown', swatch: '#5f3d25' },
  { value: 'Light brown', swatch: '#91683f' },
  { value: 'Blonde', swatch: '#d9b676' },
  { value: 'Auburn', swatch: '#7a3320' },
  { value: 'Red', swatch: '#b4502a' },
  { value: 'Gray', swatch: '#a3a3a3' },
  { value: 'White', swatch: '#f1f1ec' },
  { value: 'Bright color', swatch: 'linear-gradient(135deg, #e0559a, #7b5be0, #2fa8c9)' },
];

const HAIR_TEXTURES: Choice[] = [
  'Straight',
  'Wavy', 'Wavy 2A', 'Wavy 2B', 'Wavy 2C',
  'Curly', 'Curly 3A', 'Curly 3B', 'Curly 3C',
  'Coily', 'Coily 4A', 'Coily 4B', 'Coily 4C',
].map(value => ({ value }));

const SKIN_TONES: Choice[] = [
  { value: 'Fair', swatch: '#f6e0d0' },
  { value: 'Light', swatch: '#ecc9a8' },
  { value: 'Medium', swatch: '#d4a276' },
  { value: 'Tan', swatch: '#b97f50' },
  { value: 'Brown', swatch: '#8a5531' },
  { value: 'Deep', swatch: '#4a2c1d' },
];

const UNDERTONES: Choice[] = ['Cool', 'Neutral', 'Warm', 'Olive'].map(value => ({ value }));

export const APPEARANCE_DETAILS = [
  { field: 'skinColor', label: 'Skin tone', choices: SKIN_TONES, hint: undefined },
  {
    field: 'skinUndertone',
    label: 'Undertone',
    choices: UNDERTONES,
    hint: 'Look at the veins on your wrist. Blue or purple is usually cool, green is warm, and a mix is neutral.',
  },
  { field: 'hairColor', label: 'Hair color', choices: HAIR_COLORS, hint: undefined },
  { field: 'hairTexture', label: 'Hair texture', choices: HAIR_TEXTURES, hint: 'Pick a type such as 2C if you know yours.' },
] as const;

const findChoice = (choices: Choice[], text?: string): string | undefined =>
  choices.find(({ value }) => value.toLowerCase() === text?.trim().toLowerCase())?.value;

/**
 * These details used to be typed, so a saved one can be "straight " or "Tan - Cool Undertones". Picks the
 * choices that it clearly means, and keeps the words of anything else.
 */
export function readAppearance(profile: UserProfile): UserProfile {
  const read = { ...profile };
  const typedSkin = /^(.+?)\s*[-,]\s*(\w+) undertones?$/i.exec(profile.skinColor?.trim() ?? '');
  const tone = findChoice(SKIN_TONES, typedSkin?.[1]);
  const undertone = findChoice(UNDERTONES, typedSkin?.[2]);
  if (tone && undertone && !profile.skinUndertone) {
    read.skinColor = tone;
    read.skinUndertone = undertone;
  }
  for (const { field, choices } of APPEARANCE_DETAILS) {
    const choice = findChoice(choices, read[field]);
    if (choice) {
      read[field] = choice;
    }
  }
  return read;
}
