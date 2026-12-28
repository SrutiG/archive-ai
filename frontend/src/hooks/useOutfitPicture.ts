import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '../utils/api';
import { SAVED_OUTFITS } from './useSavedOutfits';

interface OutfitPicture {
  imageUrl: string;
  /** An item, its photo or the person's body details changed since, or a photo was not used. */
  isOutdated: boolean;
  /** Titles of the items that were copied from their photo. */
  drawnFromPhotos: string[];
}

async function requestPicture(itemIds: string[], redraw: boolean): Promise<OutfitPicture> {
  const response = await apiPost('/api/outfits/picture', { itemIds, redraw });
  const answer = await response.json();
  if (!response.ok) {
    throw new Error(answer.error);
  }
  return answer;
}

/** The outfit on a mannequin. The server makes the picture the first time, and opens the saved one after that. */
export function useOutfitPicture(itemIds: string[]) {
  const queryClient = useQueryClient();
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: ({ redraw }: { redraw: boolean }) => requestPicture(itemIds, redraw),
    // The saved outfits show their pictures too
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: SAVED_OUTFITS }),
  });
  return {
    picture: data,
    error,
    isLoading: isPending,
    open: () => mutate({ redraw: false }),
    /** Pays for a new picture. */
    redraw: () => mutate({ redraw: true }),
  };
}
