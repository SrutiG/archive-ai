import type { Choice } from './appearanceChoices';

const toChoices = (values: string[]): Choice[] => values.map(value => ({ value }));

/** The same words that items are tagged with. */
export const STYLES = toChoices([
  'Minimalist', 'Classic', 'Modern', 'Trendy', 'Edgy', 'Boho', 'Preppy', 'Athleisure', 'Streetwear', 'Romantic',
  'Feminine', 'Masculine', 'Androgynous', 'Workwear', 'Vintage', 'Sporty', 'Heritage',
]);

/** More than a few would not tell the AI much. */
export const MAX_STYLES = 4;

export const SHOP_SECTIONS = toChoices(["Women's", "Men's", 'Both']);

export const FITS = toChoices(['Closer', 'A mix', 'Looser']);

export const BODY_TEMPERATURES = toChoices(['Cold', 'Average', 'Hot']);

const sliced = (...colors: string[]): string => {
  const size = 100 / colors.length;
  return `conic-gradient(${colors.map((color, index) => `${color} ${index * size}% ${(index + 1) * size}%`).join(', ')})`;
};

export const FAVORITE_COLORS: Choice[] = [
  { value: 'All black', swatch: '#111' },
  { value: 'Neutrals', swatch: sliced('#fff', '#d9c7a5', '#8a8a8a', '#222') },
  { value: 'Earth tones', swatch: sliced('#6b4429', '#a3552f', '#6f7040', '#c49a5a') },
  { value: 'Pastels', swatch: sliced('#f3c6d3', '#c7dcf0', '#d3ead0', '#f5e9b8') },
  { value: 'Jewel tones', swatch: sliced('#0f5c4d', '#1f3d8a', '#6b1f5c', '#8a1c2c') },
  { value: 'Brights', swatch: sliced('#e53935', '#fdd835', '#1e88e5', '#ec407a') },
  { value: 'White', swatch: '#fff' },
  { value: 'Gray', swatch: '#9a9a9a' },
  { value: 'Brown', swatch: '#6b4429' },
  { value: 'Beige', swatch: '#d9c7a5' },
  { value: 'Red', swatch: '#b3261e' },
  { value: 'Orange', swatch: '#d9742b' },
  { value: 'Yellow', swatch: '#e5bd35' },
  { value: 'Green', swatch: '#3f7349' },
  { value: 'Blue', swatch: '#2f5fa8' },
  { value: 'Purple', swatch: '#6d4a9c' },
  { value: 'Pink', swatch: '#dd86a8' },
];

/** Outfits then need only a top and a bottom. The server looks for the same words. */
export const NO_SHOES = 'No shoes in my outfits';

export const COMFORT_NEEDS: { group: string; choices: Choice[] }[] = [
  {
    group: 'Fabric',
    choices: toChoices(['Soft fabrics', 'Breathable fabrics', 'Some stretch', 'Nothing itchy', 'No tags or rough seams']),
  },
  {
    group: 'Fit',
    choices: toChoices([
      'Room to move', 'Loose at the waist', 'High waists', 'Not tight on the chest', 'Comfortable sitting all day',
    ]),
  },
  { group: 'Coverage', choices: toChoices(['Longer hems', 'Covered arms', 'Higher necklines']) },
  { group: 'Dressing', choices: toChoices(['Easy to fasten', 'Easy to pull on', 'Layers I can take off']) },
  {
    group: 'Shoes',
    choices: toChoices(['Flat shoes', 'Low heels', 'Shoes I can walk far in', 'Room for a brace or insoles', NO_SHOES]),
  },
];
