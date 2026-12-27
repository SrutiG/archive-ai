import type { ProductListing } from './productListing';
import type { WardrobeItem } from './wardrobeItem';

/** The details that a shop's listing can fill in on an item. */
export type ListedDetails = Partial<
  Pick<
    WardrobeItem,
    'brand' | 'colors' | 'fabrics' | 'pattern' | 'silhouettes' | 'fit' | 'warmth' | 'sheerness' | 'formalities' | 'styleTags' | 'seasons' | 'occasions'
  >
>;

export interface FoundListing {
  listing: Pick<ProductListing, 'title' | 'brand' | 'imageUrl' | 'productUrl'>;
  details: ListedDetails;
}

/** "open" waits for the user's answer. "none" means that a search found nothing, so it is not repeated. */
export type ListingMatchStatus = 'open' | 'accepted' | 'rejected' | 'none';
