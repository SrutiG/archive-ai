import type { WardrobeItem } from '../App';
import { hasSuitableGuess } from '../constants/materials';
import { BOOT_HEIGHTS, HEEL_HEIGHTS, LEG_SHAPES, NECKLINES, RISES } from '../constants/silhouetteGroups';
import { getVisibleAttributes } from '../constants/wardrobeAttributeVisibility';
import { canBeDressy, canBeLayered, canBeUncomfortable, canBeWarm, canHaveHeel, getLengths, hasLegShape, hasRise, isBoot } from './questionFit';

export type MissingField =
  | 'color' | 'material' | 'size' | 'neckline' | 'length' | 'legShape' | 'rise' | 'heelHeight' | 'bootHeight' | 'layering' | 'warmth' | 'dressiness' | 'comfort';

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
/** Some bodysuits are saved as another kind of top, so the name counts too. */
const isBodysuit = ({ title }: WardrobeItem) => /bodysuit/i.test(title);
const hasMaterial = (item: WardrobeItem) => getVisibleAttributes(item).includes('fabrics');

/** When to ask for each field, in the order to ask. */
const IS_MISSING: Array<[MissingField, (item: WardrobeItem) => boolean]> = [
  ['color', item => !item.colors?.length],
  // Few people know this without the label, so ask only when there is a guess to confirm
  ['material', item => hasMaterial(item) && !item.fabrics?.length && Boolean(item.likelyFabrics?.length) && hasSuitableGuess(item)],
  // Someone's clothes are mostly one size, but a bag's size says which bag it is
  ['size', item => item.category === 'Bags' && !item.measurements?.size],
  ['neckline', item => isTop(item) && lacksAll(item, [...NECKLINES, ...WITHOUT_NECKLINE])],
  ['length', item => getLengths(item).length > 0 && !isBodysuit(item) && lacksAll(item, getLengths(item))],
  ['legShape', item => hasLegShape(item) && lacksAll(item, LEG_SHAPES)],
  ['rise', item => hasRise(item) && lacksAll(item, RISES)],
  ['heelHeight', item => canHaveHeel(item) && lacksAll(item, HEEL_HEIGHTS)],
  ['bootHeight', item => isBoot(item) && lacksAll(item, BOOT_HEIGHTS)],
  ['layering', item => !item.layering && canBeLayered(item)],
  ['warmth', item => !item.warmth && canBeWarm(item)],
  ['dressiness', item => !item.formalities?.length && canBeDressy(item)],
  ['comfort', item => !item.comfort && canBeUncomfortable(item)],
];

export function checkMissingFields(items: WardrobeItem[]): MissingFieldInfo[] {
  return items
    .map(item => ({
      item,
      missingFields: IS_MISSING.filter(([, isMissing]) => isMissing(item)).map(([field]) => field),
    }))
    .filter(({ missingFields }) => missingFields.length > 0);
}
