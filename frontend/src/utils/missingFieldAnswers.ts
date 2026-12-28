import type { WardrobeColorOption, WardrobeFormalityOption, WardrobeItem, WardrobeSilhouetteOption } from '../App';
import type { AutocompleteOption } from '../components/AttributeAutocomplete';
import { NECKLINES, OUTERWEAR_NECKLINES, RISES } from '../constants/silhouetteGroups';
import { COMFORT_CHOICES } from '../constants/comfort';
import { BAG_SIZE_OPTIONS, COLOR_OPTIONS, LAYERING_OPTIONS, SILHOUETTE_OPTIONS } from '../constants/wardrobeAttributes';
import type { MissingField } from './checkMissingFields';
import { getLengths, isOnlyForHotDaysOrNot } from './questionFit';

/** A material is confirmed rather than chosen from a list. See MaterialQuestion. */
export type ChoiceField = Exclude<MissingField, 'material'>;

/** Fewer and plainer than the full list of formalities, which stays in the edit form. */
const DRESSINESS_OPTIONS: Array<{ value: WardrobeFormalityOption; label: string }> = [
  { value: 'casual', label: 'Everyday' },
  { value: 'smart-casual', label: 'Dressed up' },
  { value: 'formal', label: 'Formal' },
];

/** People know when they wear a piece, not how warm it is. */
const WEATHER_OPTIONS: AutocompleteOption[] = [
  { value: 'lightweight', label: 'Hot days' },
  { value: 'medium', label: 'Mild days' },
  { value: 'warm', label: 'Cold days' },
];
const HEEL_OPTIONS: AutocompleteOption[] = [
  { value: 'flat-heel', label: 'Flat' },
  { value: 'low-heel', label: 'Low, under 2 inches' },
  { value: 'mid-heel', label: 'Medium, 2 to 3 inches' },
  { value: 'high-heel', label: 'High, over 3 inches' },
];
const BOOT_OPTIONS: AutocompleteOption[] = [
  { value: 'ankle-length', label: 'Ankle' },
  { value: 'mid-calf', label: 'Mid-calf' },
  { value: 'knee-high', label: 'Knee' },
  { value: 'over-the-knee', label: 'Over the knee' },
];
/** From narrow to wide. */
const LEG_OPTIONS: AutocompleteOption[] = [
  { value: 'skinny-leg', label: 'Skinny' },
  { value: 'tapered-leg', label: 'Tapered' },
  { value: 'straight-leg', label: 'Straight' },
  { value: 'bootcut', label: 'Bootcut' },
  { value: 'flared-leg', label: 'Flared' },
  { value: 'wide-leg', label: 'Wide' },
  { value: 'barrel-leg', label: 'Balloon or barrel' },
];
const HOT_DAY_OPTIONS: AutocompleteOption[] = [
  { value: 'lightweight', label: 'Yes' },
  { value: 'medium', label: 'No' },
];

export function askAbout(field: ChoiceField, item: WardrobeItem): string {
  switch (field) {
    case 'warmth':
      return isOnlyForHotDaysOrNot(item)
        ? `Would you wear your ${item.title} on a hot day?`
        : `When would you wear your ${item.title}?`;
    case 'layering':
      return `How would you layer your ${item.title}?`;
    case 'dressiness':
      return `How dressy would you call your ${item.title}?`;
    case 'legShape':
      return `What shape are the legs of your ${item.title}?`;
    case 'heelHeight':
      return `How high is the heel of your ${item.title}?`;
    case 'bootHeight':
      return `How far up do your ${item.title} come?`;
    case 'comfort':
      return `How long can you comfortably wear your ${item.title}?`;
    default:
      return `What's the ${field} of ${item.title}?`;
  }
}

const pick = (options: AutocompleteOption[], values: string[]) =>
  options.filter(option => values.includes(option.value));

/** The choices for fields that have the same ones for every kind of item. */
const SAME_FOR_ALL = {
  color: COLOR_OPTIONS,
  size: BAG_SIZE_OPTIONS,
  legShape: LEG_OPTIONS,
  rise: pick(SILHOUETTE_OPTIONS, RISES),
  heelHeight: HEEL_OPTIONS,
  bootHeight: BOOT_OPTIONS,
  layering: LAYERING_OPTIONS,
  dressiness: DRESSINESS_OPTIONS,
  comfort: COMFORT_CHOICES,
};

/** The choices to offer when an item's field is missing. */
export function getAnswerOptions(field: ChoiceField, item: WardrobeItem): AutocompleteOption[] {
  switch (field) {
    case 'neckline':
      return pick(SILHOUETTE_OPTIONS, item.category === 'Outerwear' ? OUTERWEAR_NECKLINES : NECKLINES);
    case 'length':
      return pick(SILHOUETTE_OPTIONS, getLengths(item));
    case 'warmth':
      return isOnlyForHotDaysOrNot(item) ? HOT_DAY_OPTIONS : WEATHER_OPTIONS;
    default:
      return SAME_FOR_ALL[field];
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
    case 'layering':
      return { layering: answer as WardrobeItem['layering'] };
    case 'dressiness':
      return { formalities: [answer as WardrobeFormalityOption] };
    case 'comfort':
      return { comfort: answer as WardrobeItem['comfort'] };
    default: {
      const known = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
      return { silhouettes: [...known, answer as WardrobeSilhouetteOption] };
    }
  }
}
