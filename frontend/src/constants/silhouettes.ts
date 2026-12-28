import { getLengths, hasRise } from '../utils/questionFit';
import {
  BOOT_HEIGHTS, HEEL_HEIGHTS, LEG_SHAPES, NECKLINES, OUTERWEAR_NECKLINES, RISES, SKIRT_LENGTHS, SLEEVES, STRAPS,
} from './silhouetteGroups';
import { SILHOUETTE_OPTIONS } from './wardrobeAttributes';

/** Lengths and rises are added to these, so that the form offers every answer that the quick questions do. */
const SILHOUETTES_BY_CATEGORY: Record<string, string[]> = {
  Tops: [
    'fit-and-flare', 'cocoon', 'trapeze', 'bodycon', 'cropped', 'column', ...SLEEVES, ...STRAPS, 'peplum',
    'asymmetrical-hem', 'v-neck', 'boat-neck', 'mock-neck', 'turtleneck', 'crew-neck', 'scoop-neck',
    'square-neck', 'sweetheart', 'off-the-shoulder', 'halter-neck', 'cowl-neck', 'hooded', 'collared',
    'collarless',
  ],
  'Tees': [
    'column', 'cropped', ...SLEEVES, 'v-neck', 'boat-neck', 'mock-neck', 'turtleneck', 'crew-neck',
    'scoop-neck', 'square-neck', 'sweetheart', 'off-the-shoulder', 'cowl-neck', 'hooded',
  ],
  'T-Shirts': [
    'column', 'cropped', ...SLEEVES, 'v-neck', 'boat-neck', 'mock-neck', 'turtleneck', 'crew-neck',
    'scoop-neck', 'square-neck', 'sweetheart', 'off-the-shoulder', 'cowl-neck', 'hooded',
  ],
  'Button-Ups': ['column', 'cropped', ...SLEEVES, 'collared', 'collarless'],
  'Sweaters': [
    'column', 'cropped', ...SLEEVES, 'mock-neck', 'turtleneck', 'boat-neck', 'v-neck', 'crew-neck', 'cowl-neck',
    'hooded', 'scoop-neck',
  ],
  'Tanks & Camis': [
    'column', 'cropped', 'bodycon', ...STRAPS, 'peplum', 'v-neck', 'asymmetrical-hem', 'halter-neck',
    'scoop-neck', 'square-neck', 'sweetheart', 'mock-neck', 'turtleneck', 'crew-neck', 'boat-neck',
  ],
  Bodysuits: [
    'column', 'cropped', 'bodycon', ...STRAPS, ...SLEEVES, 'v-neck', 'mock-neck', 'turtleneck', 'halter-neck',
    'off-the-shoulder', 'sweetheart', 'crew-neck', 'scoop-neck', 'square-neck', 'boat-neck',
  ],
  Bottoms: ['a-line', 'fit-and-flare', ...LEG_SHAPES, 'cropped', 'column', 'bodycon', 'asymmetrical-hem'],
  Pants: [...LEG_SHAPES, 'cropped', 'column', 'bodycon', 'asymmetrical-hem'],
  Jeans: [...LEG_SHAPES, 'cropped', 'column', 'asymmetrical-hem'],
  Skirt: ['a-line', 'fit-and-flare', 'trapeze', 'column', 'bodycon', 'peplum', 'asymmetrical-hem'],
  Shorts: ['cropped', 'column', 'bodycon', 'fit-and-flare', 'asymmetrical-hem'],
  Leggings: [...LEG_SHAPES, 'column', 'bodycon'],
  Joggers: [...LEG_SHAPES, 'cropped', 'column'],
  Dresses: [
    'a-line', 'fit-and-flare', 'column', 'trapeze', 'bodycon', 'cocoon', ...STRAPS, ...SLEEVES, 'peplum',
    'asymmetrical-hem', ...NECKLINES, ...SKIRT_LENGTHS,
  ],
  'Dresses & One-Pieces': [
    'a-line', 'fit-and-flare', 'column', 'trapeze', 'bodycon', 'cocoon', ...STRAPS, ...SLEEVES, 'peplum',
    'asymmetrical-hem', ...NECKLINES, ...SKIRT_LENGTHS,
  ],
  'Jumpsuits & Rompers': [...LEG_SHAPES, 'column', 'bodycon', 'fit-and-flare', 'cropped', ...SLEEVES, ...STRAPS],
  Overalls: ['column', 'cropped', ...LEG_SHAPES],
  Outerwear: ['cocoon', 'trapeze', 'bodycon', 'column', 'cropped', 'sleeveless', ...SLEEVES, ...OUTERWEAR_NECKLINES],
  Shoes: [...HEEL_HEIGHTS, 'platform'],
  Boots: [...HEEL_HEIGHTS, 'platform', ...BOOT_HEIGHTS],
  'Underwear & Sleepwear': ['bodycon', 'fit-and-flare', 'column', ...STRAPS, ...SLEEVES],
  Swimwear: ['bodycon', ...STRAPS, ...SLEEVES],
  Activewear: [...LEG_SHAPES, 'bodycon', 'fit-and-flare', 'cropped', 'column', ...STRAPS, ...SLEEVES],
  default: [
    'a-line', 'column', 'fit-and-flare', 'cocoon', 'trapeze', 'bodycon', ...LEG_SHAPES, 'cropped', ...SLEEVES,
    ...STRAPS, 'peplum', 'asymmetrical-hem', 'v-neck', 'boat-neck', 'mock-neck', 'turtleneck', 'crew-neck',
    'scoop-neck', 'square-neck', 'sweetheart', 'off-the-shoulder', 'halter-neck', 'cowl-neck', 'hooded',
    'collared', 'collarless', 'other',
  ],
};

/** The silhouettes that suit a kind of item, and any others that it already has, so that they can be removed. */
export function getSilhouetteOptions(category: string, subCategory: string, selected: string[]) {
  const kind = { category, subCategory };
  const suitable = [
    ...(SILHOUETTES_BY_CATEGORY[subCategory] ?? SILHOUETTES_BY_CATEGORY[category] ?? SILHOUETTES_BY_CATEGORY.default),
    ...getLengths(kind),
    ...(hasRise(kind) ? RISES : []),
  ];
  const options = SILHOUETTE_OPTIONS.filter(({ value }) => suitable.includes(value));
  const extra = selected
    .filter(value => !options.some(option => option.value === value))
    .map(value => SILHOUETTE_OPTIONS.find(option => option.value === value) ?? { value, label: value });
  return [...options, ...extra];
}
