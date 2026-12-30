import type { WardrobeItem } from '../App';
import { COMFORT_CHOICES } from '../constants/comfort';
import { buildOptions, LAYERING_OPTIONS } from '../constants/wardrobeAttributes';
import { answerComfort } from './answerComfort';

/** The details that a dislike can change, in the order to show them. */
const DETAIL_LABELS = {
  fit: 'Fit',
  warmth: 'Warmth',
  sheerness: 'See-through',
  layering: 'Layering',
  comfort: 'Comfortable for',
  colors: 'Colors',
  silhouettes: 'Shape',
  formalities: 'Formality',
  seasons: 'Seasons',
  occasions: 'Occasions',
} satisfies Partial<Record<keyof WardrobeItem, string>>;

type Detail = keyof typeof DETAIL_LABELS;
const DETAILS = Object.keys(DETAIL_LABELS) as Detail[];

/** Something to remember about an item, drawn from why the user disliked an outfit. */
export interface ItemUpdate {
  itemId: string;
  /** A sentence to add to the item's description. */
  note?: string;
  details: Partial<Pick<WardrobeItem, Detail>>;
}

const NAMED_CHOICES = [...LAYERING_OPTIONS, ...COMFORT_CHOICES];

const nameChoice = (value: string): string =>
  (NAMED_CHOICES.find(choice => choice.value === value) ?? buildOptions([value])[0]).label;

const nameChoices = (item: Partial<WardrobeItem>, detail: Detail): string =>
  [item[detail] ?? []].flat().map(nameChoice).join(', ');

/** Such as "Fit: Slim (was Regular)". */
export function describeDetailChanges({ details }: ItemUpdate, item: WardrobeItem): string[] {
  return DETAILS.filter(detail => details[detail]).map(detail => {
    const before = nameChoices(item, detail);
    return `${DETAIL_LABELS[detail]}: ${nameChoices(details, detail)}${before && ` (was ${before})`}`;
  });
}

function addSentence(description: string, sentence: string): string {
  const text = description.trim();
  if (!text) return sentence;
  return /[.!?]$/.test(text) ? `${text} ${sentence}` : `${text}. ${sentence}`;
}

export function toItemChange({ note, details }: ItemUpdate, item: WardrobeItem): Partial<WardrobeItem> {
  const change: Partial<WardrobeItem> = { ...details };
  if (details.comfort) {
    Object.assign(change, answerComfort(details.comfort));
  }
  if (note) {
    change.description = addSentence(item.description ?? '', note);
    // The server would otherwise read the kind again from the words, and "too tight over a blazer" is not a blazer
    change.subCategory = item.subCategory;
  }
  return change;
}
