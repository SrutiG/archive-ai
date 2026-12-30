import type { UserProfile } from '../App';

export interface Choice {
  value: string;
  /** What to show when it is not the value itself. */
  label?: string;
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

export const HAIR_KINDS = [
  { kind: 'Straight', types: [] },
  { kind: 'Wavy', types: ['2A', '2B', '2C'] },
  { kind: 'Curly', types: ['3A', '3B', '3C'] },
  { kind: 'Coily', types: ['4A', '4B', '4C'] },
];

const HAIR_TEXTURES = HAIR_KINDS.flatMap(({ kind, types }) => [kind, ...types.map(type => `${kind} ${type}`)]);

export const HAIR_LENGTHS: Choice[] = ['Very short', 'Chin length', 'Shoulder length', 'Long', 'Very long'].map(value => ({ value }));

/** The server explains the times to the stylist by the same words. */
export const HAIR_TIMES: Choice[] = ['As little as possible', 'Up to 10 minutes', 'I like styling it'].map(value => ({ value }));

export const HAIR_NOTES: Choice[] = [
  'Gets frizzy', 'Tangles easily', 'Very thick', 'Fine or thin', 'Does not hold a style', 'Ties and clips slip out', 'I use a dryer or hot tools',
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
] as const;

/** These details used to be typed. Text that is not one of the choices starts as not picked. */
export function withoutTypedAppearance(profile: UserProfile): UserProfile {
  const known = { ...profile };
  for (const { field, choices } of APPEARANCE_DETAILS) {
    if (!choices.some(({ value }) => value === profile[field])) {
      known[field] = undefined;
    }
  }
  if (!HAIR_TEXTURES.some(texture => texture === profile.hairTexture)) {
    known.hairTexture = undefined;
  }
  return known;
}
