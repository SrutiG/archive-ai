import type { WardrobeItem } from '../App';
import { hasSuitableGuess } from '../constants/materials';
import { NECKLINES, RISES } from '../constants/silhouetteGroups';
import { getVisibleAttributes } from '../constants/wardrobeAttributeVisibility';
import { canBeDressy, canBeWarm, getLengths } from './questionFit';

export type MissingField = 'color' | 'material' | 'size' | 'neckline' | 'length' | 'rise' | 'warmth' | 'dressiness';

export interface MissingFieldInfo {
  item: WardrobeItem;
  missingFields: MissingField[];
}

/** These say all there is to say about the top edge. */
const WITHOUT_NECKLINE = ['strapless', 'one-shoulder'];

const lacksAll = (item: WardrobeItem, choices: string[]) => {
  const silhouettes = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
  return !silhouettes.some(silhouette => choices.includes(silhouette));
};

const isTop = ({ category }: WardrobeItem) => category === 'Tops' || category === 'Outerwear';
/** Overalls hang from the shoulders, so nobody thinks about where the waist sits. */
const hasRise = ({ category, subCategory }: WardrobeItem) => category === 'Bottoms' && subCategory !== 'Overalls';
/** Some bodysuits are saved as another kind of top, so the name counts too. */
const isBodysuit = ({ title }: WardrobeItem) => /bodysuit/i.test(title);
const hasMaterial = ({ category }: WardrobeItem) => getVisibleAttributes(category).includes('fabrics');

/** When to ask for each field, in the order to ask. */
const IS_MISSING: Array<[MissingField, (item: WardrobeItem) => boolean]> = [
  ['color', item => !item.colors?.length],
  // Few people know this without the label, so ask only when there is a guess to confirm
  ['material', item => hasMaterial(item) && !item.fabrics?.length && Boolean(item.likelyFabrics?.length) && hasSuitableGuess(item)],
  // Someone's clothes are mostly one size, but a bag's size says which bag it is
  ['size', item => item.category === 'Bags' && !item.measurements?.size],
  ['neckline', item => isTop(item) && lacksAll(item, [...NECKLINES, ...WITHOUT_NECKLINE])],
  ['length', item => getLengths(item).length > 0 && !isBodysuit(item) && lacksAll(item, getLengths(item))],
  ['rise', item => hasRise(item) && lacksAll(item, RISES)],
  ['warmth', item => !item.warmth && canBeWarm(item)],
  ['dressiness', item => !item.formalities?.length && canBeDressy(item)],
];

export function checkMissingFields(items: WardrobeItem[]): MissingFieldInfo[] {
  return items
    .map(item => ({
      item,
      missingFields: IS_MISSING.filter(([, isMissing]) => isMissing(item)).map(([field]) => field),
    }))
    .filter(({ missingFields }) => missingFields.length > 0);
}
