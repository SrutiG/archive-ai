import type { WardrobeItem } from './wardrobeItem';

/** Something the user always or never wants, in their own words. */
export interface StyleRule {
  id: string;
  text: string;
  /** Item ids. No item of the first list may be worn with an item of the second. Code checks this part. */
  neverTogether?: [string[], string[]];
  createdAt: string;
}

/** Only knows about `neverTogether`. The rest of a rule takes judgment, so the AI is told about it. */
export function breaksRule(items: WardrobeItem[], { neverTogether }: StyleRule): boolean {
  if (!neverTogether) return false;
  const [first, second] = neverTogether;
  // The lists can share items, as in "never two collared shirts", so an item does not clash with itself.
  return items.some(item => first.includes(item.id) && items.some(other => other !== item && second.includes(other.id)));
}
