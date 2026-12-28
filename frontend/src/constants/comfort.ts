import type { WardrobeItem } from '../App';
import type { ItemKind } from '../utils/questionFit';

/** The same values as COMFORTS and WEARABLE_WHENS in `backend/src/domain/attributeOptions.ts`. */
export const COMFORT_CHOICES = [
  { value: 'all-day', label: 'All day' },
  { value: 'few-hours', label: 'A few hours' },
  { value: 'few-minutes', label: 'A few minutes' },
];

interface WearableWhenChoice {
  value: NonNullable<WardrobeItem['wearableWhen']>;
  label: string;
  /** How the edit form says it once the question is folded away. */
  summary: string;
}

const LAYER_UNDER: WearableWhenChoice = { value: 'layer-under', label: 'With a layer under it', summary: 'OK with a layer under it' };
/** Something goes under these too, but nobody calls a sock a layer. */
const SOCKS_UNDER: WearableWhenChoice = { value: 'layer-under', label: 'With socks or tights', summary: 'OK with socks or tights' };
const LITTLE_WALKING: WearableWhenChoice = {
  value: 'little-walking', label: "When I won't walk much", summary: "OK when I won't walk much",
};
const FOR_ANYTHING: WearableWhenChoice[] = [
  { value: 'special-occasion', label: 'For something special', summary: 'OK for something special' },
  { value: 'asked-for', label: 'Only if I ask', summary: 'Only if I ask' },
];

const GOES_OVER_A_LAYER = ['Tops', 'Bottoms', 'Dresses', 'Dresses & One-Pieces', 'Outerwear', 'Activewear'];
const TOO_TIGHT_FOR_A_LAYER = ['Leggings', 'Bodysuits'];

/** When a piece of this kind can still be fine to wear. Nobody wears a layer under a necklace, unless they saved that. */
export function getWearableWhenChoices({ category, subCategory = '' }: ItemKind, saved: string): WearableWhenChoice[] {
  if (category === 'Shoes') {
    return subCategory === 'Sandals' && saved !== 'layer-under'
      ? [LITTLE_WALKING, ...FOR_ANYTHING]
      : [SOCKS_UNDER, LITTLE_WALKING, ...FOR_ANYTHING];
  }
  const hasLayerUnder = GOES_OVER_A_LAYER.includes(category) && !TOO_TIGHT_FOR_A_LAYER.includes(subCategory);
  return hasLayerUnder || saved === 'layer-under' ? [LAYER_UNDER, ...FOR_ANYTHING] : FOR_ANYTHING;
}
