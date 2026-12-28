import { AIServiceError } from '../aiClient';
import * as db from '../database';
import type { FoundListing, ListedDetails, ProductListing, WardrobeItem } from '../domain';
import { formatQuickEntryTitle } from '../domain/titles';
import { RequestError } from '../shared/requestError';
import { describeVersion, readFullDescription } from './foundItems';
import { withoutBlanks } from './itemAttributes';
import { extractItemMetadata } from './itemMetadata';
import { getOwnItem } from './items';
import { isSureMatch } from './listingCheck';
import { countListingSearch } from './paidCallQuota';
import { keepShopPhoto } from './photoLoading';
import { deletePhoto, externalImageUrl, hasWorkingPhoto, withPhotoLinks } from './photos';
import { findExactListing } from './productSearch/webSearch';

/** Few enough to stay well below the limit on requests to the AI service. */
const ITEMS_PER_SEARCH = 3;

/** Resale sites get new listings all the time, so an item that had none is worth another look. */
const SEARCH_AGAIN_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

/** An item that has a photo and all of these has little to gain from its listing. */
const DETAILS_WORTH_A_SEARCH = ['colors', 'fabrics', 'formalities', 'seasons', 'occasions'] as const;

type OfferedMatch = Pick<db.OpenMatch, 'itemId' | 'listing'>;

export async function listOpenMatches(userId: string): Promise<OfferedMatch[]> {
  const matches = await db.getOpenListingMatches(userId);
  return matches.map(({ itemId, listing }) => ({ itemId, listing }));
}

/**
 * Looks up the next few items that were not looked up lately. Those with a brand come first, because
 * "Sheer turtleneck" could be from anywhere, and then those that miss the most.
 * Returns false when the wardrobe has none left. An item whose search fails is tried again later.
 */
export async function findMoreMatches(userId: string): Promise<boolean> {
  const [items, searchedIds] = await Promise.all([
    db.getItemsByUser(userId),
    db.getItemIdsWithListingSearch(userId, new Date(Date.now() - SEARCH_AGAIN_AFTER_MS)),
  ]);
  const batch = items
    .filter(item => !searchedIds.has(item.id) && countMissing(item) > 0)
    .sort((a, b) => Number(Boolean(b.brand)) - Number(Boolean(a.brand)) || countMissing(b) - countMissing(a))
    .slice(0, ITEMS_PER_SEARCH);

  const searches = await Promise.allSettled(batch.map(item => searchForItem(userId, item)));
  const failure = searches.find(search => search.status === 'rejected');
  if (failure) {
    throw failure.reason;
  }
  return batch.length > 0;
}

function countMissing(item: WardrobeItem): number {
  const missing = DETAILS_WORTH_A_SEARCH.filter(detail => !item[detail]?.length);
  return missing.length + (hasWorkingPhoto(item) ? 0 : 1);
}

async function searchForItem(userId: string, item: WardrobeItem): Promise<void> {
  if (await countListingSearch()) {
    await db.saveListingSearch(userId, item.id, await findListing(item));
  }
}

async function findListing(item: WardrobeItem): Promise<FoundListing | null> {
  const itemDescription = describeItem(item);
  const listing = await findExactListing(itemDescription);
  const imageUrl = externalImageUrl(listing?.imageUrl);
  // Without a photo, the user cannot tell whether it is their item
  if (!listing || !imageUrl || !(await isSureMatch(item, itemDescription, { ...listing, imageUrl }))) {
    return null;
  }

  const metadata = await extractItemMetadata(listing.title, await readFullDescription(listing), imageUrl);
  if (metadata.aiWarning) {
    throw new AIServiceError('unavailable');
  }
  return {
    listing: { title: listing.title, brand: listing.brand, imageUrl, productUrl: listing.productUrl },
    details: withoutBlanks(pickListed({ ...metadata, brand: listing.brand as WardrobeItem['brand'] })),
  };
}

/** Leaves out what a listing cannot know about the user's own piece, such as its size. */
const pickListed = ({
  brand, colors, fabrics, pattern, silhouettes, fit, warmth, sheerness, formalities, styleTags, seasons, occasions,
}: ListedDetails): ListedDetails => ({
  brand, colors, fabrics, pattern, silhouettes, fit, warmth, sheerness, formalities, styleTags, seasons, occasions,
});

function describeItem({ title, brand, category, colors, fabrics, measurements, description }: WardrobeItem): string {
  return [
    `Item: ${title}`,
    brand && `Brand: ${brand}`,
    `Category: ${category}`,
    colors?.length && `Color: ${colors.join(', ')}`,
    fabrics?.length && `Material: ${fabrics.join(', ')}`,
    // The size of a bag tells which bag it is. Other listings come in every size.
    category === 'Bags' && measurements?.size && `Size: ${measurements.size}`,
    description && `Owner's notes: ${description}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Records the user's answer to "Is this your item?". A yes fills in what the item is missing and never
 * changes what the user wrote. `filled` names the fields that were filled in.
 */
export async function answerMatch(
  userId: string,
  itemId: string,
  isMatch: boolean
): Promise<{ item: WardrobeItem; filled: string[] }> {
  const item = await getOwnItem(userId, itemId);
  const match = (await db.getOpenListingMatches(userId)).find(open => open.itemId === itemId);
  if (!match || !(await db.answerListingMatch(itemId, isMatch ? 'accepted' : 'rejected'))) {
    throw new RequestError(404, 'There is no listing waiting for an answer for this item.');
  }

  const missing = isMatch ? missingDetails(item, match) : {};
  return { item: await fillIn(userId, itemId, missing), filled: Object.keys(missing) };
}

/** Fills in what an item is missing from the listing that its owner picked. */
export async function fillInFromVersion(userId: string, itemId: string, version: ProductListing): Promise<WardrobeItem> {
  const item = await getOwnItem(userId, itemId);
  const { title, category, subCategory, imageUrl, productUrl, description, ...details } = await describeVersion(version);
  if (!imageUrl) {
    throw new RequestError(400, 'That listing has no photo.');
  }
  const missing = {
    ...missingDetails(item, { listing: { title, imageUrl }, details: withoutBlanks(pickListed(details)) }),
    // They just picked this photo and page, also when the item had others. Its own photo may no longer open.
    imageUrl,
    ...withoutBlanks({ productUrl, description: isUndescribed(item) ? description : undefined }),
  };
  // The item's name alone did not tell what kind of piece it is, so its category was a guess too
  const isKindUnknown = !item.subCategory || item.subCategory === 'Other';
  const updated = await fillIn(userId, itemId, isKindUnknown ? { ...missing, category, subCategory } : missing);
  await deletePhoto(item.imageUrl);
  return updated;
}

/** Quick entry repeats the title when the user said nothing more. */
const isUndescribed = ({ title, description = '' }: WardrobeItem) =>
  !description || formatQuickEntryTitle(description) === formatQuickEntryTitle(title);

async function fillIn(userId: string, itemId: string, missing: Partial<WardrobeItem>): Promise<WardrobeItem> {
  const imageUrl = missing.imageUrl && (await keepShopPhoto(missing.imageUrl));
  await db.updateItem(itemId, imageUrl ? { ...missing, imageUrl } : missing);
  const [updated] = await withPhotoLinks([await getOwnItem(userId, itemId)]);
  return updated;
}

function missingDetails(item: WardrobeItem, { listing, details }: FoundListing): Partial<WardrobeItem> {
  // `silhouette` is the older, single-value field, and an item can have only that one
  const known = withoutBlanks({ ...item, silhouettes: item.silhouettes ?? item.silhouette });
  const missing: ListedDetails & { imageUrl?: string; productUrl?: string } = Object.fromEntries(
    Object.entries(details).filter(([field]) => !(field in known))
  );
  if (!hasWorkingPhoto(item)) {
    missing.imageUrl = listing.imageUrl;
  }
  if (!item.productUrl && listing.productUrl) {
    missing.productUrl = listing.productUrl;
  }
  return missing;
}
