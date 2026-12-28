import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '../utils/api';
import { readJson } from '../utils/readJson';
import { SAVED_OUTFITS, type SavedOutfit } from './useSavedOutfits';

/**
 * Has the server find out which saved outfits work without hair or makeup, once for each outfit. It costs
 * money, so it only happens when someone asks for such outfits.
 */
export function useHairAndMakeupCheck(outfits: SavedOutfit[], isWanted: boolean) {
  const queryClient = useQueryClient();
  const uncheckedIds = outfits.filter(outfit => outfit.worksWithoutHairOrMakeup === undefined).map(({ id }) => id);

  const { isFetching, isError } = useQuery({
    // The server takes a limited number at once, so what is left over is a new request
    queryKey: ['hair and makeup check', uncheckedIds],
    queryFn: async () => {
      const answers = await readJson<Record<string, boolean>>(apiPost('/api/outfits/saved/hair-and-makeup', {}));
      queryClient.setQueryData<SavedOutfit[]>(SAVED_OUTFITS, saved =>
        saved?.map(outfit => (outfit.id in answers ? { ...outfit, worksWithoutHairOrMakeup: answers[outfit.id] } : outfit))
      );
      return answers;
    },
    enabled: isWanted && uncheckedIds.length > 0,
    staleTime: Infinity,
    retry: false,
  });

  return { isChecking: isFetching, checkFailed: isWanted && isError };
}
