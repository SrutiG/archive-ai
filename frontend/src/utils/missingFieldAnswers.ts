import type { WardrobeColorOption, WardrobeItem, WardrobeSilhouetteOption } from '../App';
import type { AutocompleteOption } from '../components/AttributeAutocomplete';
import { BOTTOM_LENGTHS, NECKLINES, OUTERWEAR_NECKLINES, RISES, TOP_LENGTHS } from '../constants/silhouetteGroups';
import { BAG_SIZE_OPTIONS, COLOR_OPTIONS, SILHOUETTE_OPTIONS } from '../constants/wardrobeAttributes';
import type { MissingField } from './checkMissingFields';

/** A material is confirmed rather than chosen from a list. See MaterialQuestion. */
export type ChoiceField = Exclude<MissingField, 'material'>;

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
  }
}

/** The change to an item that an answer stands for. */
export function toItemChange(item: WardrobeItem, field: ChoiceField, answer: string): Partial<WardrobeItem> {
  switch (field) {
    case 'color':
      return { colors: [answer as WardrobeColorOption] };
    case 'size':
      return { measurements: { ...item.measurements, size: answer } };
    default: {
      const known = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
      return { silhouettes: [...known, answer as WardrobeSilhouetteOption] };
    }
  }
}
