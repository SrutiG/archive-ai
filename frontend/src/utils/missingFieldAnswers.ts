import type { WardrobeColorOption, WardrobeFormalityOption, WardrobeItem, WardrobeSilhouetteOption } from '../App';
import type { AutocompleteOption } from '../components/AttributeAutocomplete';
import { BOTTOM_LENGTHS, NECKLINES, OUTERWEAR_NECKLINES, RISES, TOP_LENGTHS } from '../constants/silhouetteGroups';
import { BAG_SIZE_OPTIONS, COLOR_OPTIONS, SILHOUETTE_OPTIONS, WARMTH_OPTIONS } from '../constants/wardrobeAttributes';
import type { MissingField } from './checkMissingFields';

/** A material is confirmed rather than chosen from a list. See MaterialQuestion. */
export type ChoiceField = Exclude<MissingField, 'material'>;

/** Fewer and plainer than the full list of formalities, which stays in the edit form. */
const DRESSINESS_OPTIONS: Array<{ value: WardrobeFormalityOption; label: string }> = [
  { value: 'casual', label: 'Everyday' },
  { value: 'smart-casual', label: 'Dressed up' },
  { value: 'formal', label: 'Formal' },
];

export function askAbout(field: ChoiceField, title: string): string {
  switch (field) {
    case 'warmth':
      return `How warm is ${title}?`;
    case 'dressiness':
      return `How dressy is ${title}?`;
    default:
      return `What's the ${field} of ${title}?`;
  }
}

const pick = (options: AutocompleteOption[], values: string[]) =>
  options.filter(option => values.includes(option.value));

/** The choices to offer when an item's field is missing. */
export function getAnswerOptions(field: ChoiceField, category: string): AutocompleteOption[] {
  switch (field) {
    case 'color':
      return COLOR_OPTIONS;
    case 'size':
      return BAG_SIZE_OPTIONS;
    case 'neckline':
      return pick(SILHOUETTE_OPTIONS, category === 'Outerwear' ? OUTERWEAR_NECKLINES : NECKLINES);
    case 'length':
      return pick(SILHOUETTE_OPTIONS, category === 'Bottoms' ? BOTTOM_LENGTHS : TOP_LENGTHS);
    case 'rise':
      return pick(SILHOUETTE_OPTIONS, RISES);
    case 'warmth':
      return WARMTH_OPTIONS;
    case 'dressiness':
      return DRESSINESS_OPTIONS;
  }
}

/** The change to an item that an answer stands for. */
export function toItemChange(item: WardrobeItem, field: ChoiceField, answer: string): Partial<WardrobeItem> {
  switch (field) {
    case 'color':
      return { colors: [answer as WardrobeColorOption] };
    case 'size':
      return { measurements: { ...item.measurements, size: answer } };
    case 'warmth':
      return { warmth: answer as WardrobeItem['warmth'] };
    case 'dressiness':
      return { formalities: [answer as WardrobeFormalityOption] };
    default: {
      const known = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
      return { silhouettes: [...known, answer as WardrobeSilhouetteOption] };
    }
  }
}
