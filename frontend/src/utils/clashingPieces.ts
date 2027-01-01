import type { WardrobeItem } from '../App';
import type { StyleRuleDraft } from '../hooks/useStyleRules';

/** The first worn piece that the user's own rules never put together with this one. */
export function findClash(item: WardrobeItem, worn: WardrobeItem[], rules: StyleRuleDraft[]): WardrobeItem | undefined {
  const otherSides = rules.flatMap(({ neverTogether: [left, right] = [[], []] }) => [
    ...(left.includes(item.id) ? right : []),
    ...(right.includes(item.id) ? left : []),
  ]);
  return worn.find(({ id }) => otherSides.includes(id));
}
