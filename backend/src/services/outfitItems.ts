import type { WardrobeItem } from '../domain';
import { normalizeTitleKey } from '../domain/titles';
import { formatQuickEntryTitle } from '../llmService';
import { parseStringList } from '../shared/formFields';
import { RequestError } from '../shared/requestError';

/** How an outfit refers to its items. Outfits saved long ago have titles only. */
export interface ItemReferences {
  itemIds?: unknown;
  itemTitles?: unknown;
}

/**
 * Finds the items of an outfit in the user's own wardrobe, by id or else by title.
 * Refuses the request if any of them is not there. `purpose` completes the error message.
 */
export function requireOutfitItems(
  wardrobe: WardrobeItem[],
  references: ItemReferences,
  purpose: string
): WardrobeItem[] {
  const byId = new Map(wardrobe.map(item => [item.id, item]));
  const byTitle = new Map(wardrobe.map(item => [normalizeTitleKey(item.title), item]));
  const ids = parseStringList(references.itemIds);
  const titles = parseStringList(references.itemTitles);

  const findById = (id: string, index: number) =>
    byId.get(id) ?? byTitle.get(normalizeTitleKey(titles[index] ?? ''));
  const matches =
    ids.length > 0 ? ids.map(findById) : titles.map(title => byTitle.get(normalizeTitleKey(title)));

  const items = matches.filter((item): item is WardrobeItem => item !== undefined);
  if (items.length === 0) {
    throw new RequestError(400, `At least one valid wardrobe item is required to ${purpose}`);
  }
  if (items.length < matches.length) {
    const isMissing = (_: string, index: number) => matches[index] === undefined;
    throw ids.length > 0
      ? new RequestError(400, 'Some provided item IDs were not found in your wardrobe', {
          missingItemIds: ids.filter(isMissing),
        })
      : new RequestError(400, 'Some items not found in wardrobe', { invalidItems: titles.filter(isMissing) });
  }
  return items;
}

/** Shows each item under its current title, or its last known one if it was deleted since. */
export function createReferenceRefresher(wardrobe: WardrobeItem[]) {
  const titleById = new Map(wardrobe.map(item => [item.id, item.title]));
  const titleByKey = new Map(wardrobe.map(item => [normalizeTitleKey(item.title), item.title]));

  return (references: { itemIds?: string[]; itemTitles?: string[] }) => {
    const itemIds = (references.itemIds ?? []).filter(id => typeof id === 'string' && id.trim());
    const knownTitles = (references.itemTitles ?? []).map(
      title => titleByKey.get(normalizeTitleKey(title)) ?? formatQuickEntryTitle(title)
    );
    const itemTitles =
      itemIds.length > 0
        ? itemIds.map((id, index) => titleById.get(id) ?? (knownTitles[index] || `Item ${index + 1}`))
        : knownTitles;
    return { itemIds, itemTitles };
  };
}
