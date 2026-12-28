import type { WardrobeItem } from '../App';
import { hasSuitableGuess } from '../constants/materials';
import { BOTTOM_LENGTHS, NECKLINES, RISES, TOP_LENGTHS } from '../constants/silhouetteGroups';
import { getVisibleAttributes } from '../constants/wardrobeAttributeVisibility';

export type MissingField = 'color' | 'material' | 'size' | 'neckline' | 'length' | 'rise' | 'warmth' | 'dressiness';

export interface MissingFieldInfo {
  item: WardrobeItem;
  missingFields: MissingField[];
}

const lacksAll = (item: WardrobeItem, choices: string[]) => {
  const silhouettes = item.silhouettes ?? (item.silhouette ? [item.silhouette] : []);
  return !silhouettes.some(silhouette => choices.includes(silhouette));
};

const isTop = ({ category }: WardrobeItem) => category === 'Tops' || category === 'Outerwear';
const isBottom = ({ category }: WardrobeItem) => category === 'Bottoms';
const isBodysuit = ({ title, subCategory = '' }: WardrobeItem) => /bodysuit/i.test(`${title} ${subCategory}`);
const hasMaterial = ({ category }: WardrobeItem) => getVisibleAttributes(category).includes('fabrics');

/** When to ask for each field, in the order to ask. */
const IS_MISSING: Array<[MissingField, (item: WardrobeItem) => boolean]> = [
  ['color', item => !item.colors?.length],
  // Few people know this without the label, so ask only when there is a guess to confirm
  ['material', item => hasMaterial(item) && !item.fabrics?.length && Boolean(item.likelyFabrics?.length) && hasSuitableGuess(item)],
  // Someone's clothes are mostly one size, but a bag's size says which bag it is
  ['size', item => item.category === 'Bags' && !item.measurements?.size],
  ['neckline', item => isTop(item) && lacksAll(item, NECKLINES)],
  ['length', item => isTop(item) && !isBodysuit(item) && lacksAll(item, TOP_LENGTHS)],
  ['length', item => isBottom(item) && lacksAll(item, BOTTOM_LENGTHS)],
  ['rise', item => isBottom(item) && lacksAll(item, RISES)],
  ['warmth', item => !item.warmth && getVisibleAttributes(item.category).includes('warmth')],
  ['dressiness', item => !item.formalities?.length && getVisibleAttributes(item.category).includes('formalities')],
];

export function checkMissingFields(items: WardrobeItem[]): MissingFieldInfo[] {
  return items
    .map(item => ({
      item,
      missingFields: IS_MISSING.filter(([, isMissing]) => isMissing(item)).map(([field]) => field),
    }))
    .filter(({ missingFields }) => missingFields.length > 0);
}
