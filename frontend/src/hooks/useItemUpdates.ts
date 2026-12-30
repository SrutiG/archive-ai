import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '../utils/api';
import type { ItemUpdate } from '../utils/itemUpdate';
import { readJson } from '../utils/readJson';

const NO_UPDATES: ItemUpdate[] = [];

/**
 * What a dislike says about the user's items. Each update waits here until they save or skip it. Only a new dislike is
 * checked, because asking again after a reload costs money and brings back what they skipped.
 */
export function useItemUpdates(dislikeId: string, isNew: boolean) {
  const queryClient = useQueryClient();
  const queryKey = ['item updates', dislikeId];
  const { data, isLoading, isError } = useQuery({
    queryKey,
    queryFn: () => readJson<ItemUpdate[]>(apiPost(`/api/outfits/feedback/${dislikeId}/item-updates`, {})),
    enabled: isNew,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const drop = (itemId: string) =>
    queryClient.setQueryData<ItemUpdate[]>(queryKey, updates => updates?.filter(update => update.itemId !== itemId));

  return { updates: data ?? NO_UPDATES, isLoading, isError, drop };
}
