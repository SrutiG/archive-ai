import { useQueries } from '@tanstack/react-query';
import type { WardrobeItem } from '../App';
import { doesPhotoOpen } from '../utils/photoLoading';

/** Photos that the app keeps itself do not disappear, so only those on a shop's site need a look. */
const isOnShopSite = ({ imageUrl = '' }: WardrobeItem) =>
  imageUrl.startsWith('http') && !imageUrl.includes('/storage/v1/object/');

/** Finds the items that have no photo to show, also when a shop has taken theirs down. */
export function useItemsWithoutPhoto(items: WardrobeItem[]): WardrobeItem[] {
  const onShopSites = items.filter(isOnShopSite);
  const checks = useQueries({
    queries: onShopSites.map(({ imageUrl = '' }) => ({
      queryKey: ['does photo open', imageUrl],
      queryFn: () => doesPhotoOpen(imageUrl),
      staleTime: Infinity,
    })),
  });
  const brokenIds = new Set(onShopSites.filter((_, index) => checks[index].data === false).map(({ id }) => id));
  return items.filter(({ id, imageUrl }) => !imageUrl?.startsWith('http') || brokenIds.has(id));
}
