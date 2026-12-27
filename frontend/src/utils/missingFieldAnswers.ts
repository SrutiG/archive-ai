import type { WardrobeColorOption, WardrobeFabricOption, WardrobeItem, WardrobeSilhouetteOption } from '../App';
import type { AutocompleteOption } from '../components/AttributeAutocomplete';
import { BOTTOM_LENGTHS, NECKLINES, OUTERWEAR_NECKLINES, RISES, TOP_LENGTHS } from '../constants/silhouetteGroups';
import { BAG_SIZE_OPTIONS, COLOR_OPTIONS, FABRIC_OPTIONS, SILHOUETTE_OPTIONS } from '../constants/wardrobeAttributes';
import type { MissingField } from './checkMissingFields';

/** Clothes can be made of anything, so only these categories have a shorter list. */
const MATERIALS_BY_CATEGORY: Record<string, string[]> = {
  Bags: ['leather', 'suede', 'nylon', 'canvas', 'polyester', 'synthetic', 'satin', 'other'],
  Shoes: ['leather', 'suede', 'canvas', 'knit', 'synthetic', 'satin', 'velvet', 'other'],
};

const pick = (options: AutocompleteOption[], values: string[]) =>
  options.filter(option => values.includes(option.value));

/** The choices to offer when an item's field is missing. */
export function getAnswerOptions(field: MissingField, category: string): AutocompleteOption[] {
  switch (field) {
    case 'color':
      return COLOR_OPTIONS;
    case 'material':
      return category in MATERIALS_BY_CATEGORY ? pick(FABRIC_OPTIONS, MATERIALS_BY_CATEGORY[category]) : FABRIC_OPTIONS;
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
export function toItemChange(item: WardrobeItem, field: MissingField, answer: string): Partial<WardrobeItem> {
  switch (field) {
    case 'color':
      return { colors: [answer as WardrobeColorOption] };
    case 'material':
      return { fabrics: [answer as WardrobeFabricOption] };
    case 'size':
      return { measurements: { ...item.measurements, size: answer } };
    default: {
      const known = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
      return { silhouettes: [...known, answer as WardrobeSilhouetteOption] };
    }
  }
}
