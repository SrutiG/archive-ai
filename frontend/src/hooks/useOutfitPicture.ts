import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '../utils/api';
import { SAVED_OUTFITS } from './useSavedOutfits';

interface OutfitPicture {
  imageUrl: string;
  /** An item, its photo or the person's body details or their choice between a mannequin and themselves changed since, or a photo was not used. */
  isOutdated: boolean;
  /** Titles of the items that were copied from their photo. */
  drawnFromPhotos: string[];
}

/** The pictures that are already made, with the outfits they show. */
export const OUTFIT_PICTURES = ['outfit pictures'];

interface PictureRequest {
  itemIds: string[];
  /** Pays for a new picture even if there is one. */
  redraw: boolean;
  /** The items of the outfit that the user changed into this one. Its picture is changed, so the rest looks the same. */
  changedFrom?: string[];
}

export async function requestPicture(request: PictureRequest): Promise<OutfitPicture> {
  const response = await apiPost('/api/outfits/picture', request);
  const answer = await response.json();
  if (!response.ok) {
    throw new Error(answer.error);
  }
  return answer;
}

/** The outfit, drawn by AI or on the user. The server makes the picture the first time, and opens the saved one after that. */
export function useOutfitPicture(itemIds: string[]) {
  const queryClient = useQueryClient();
  const { mutate, data, error, isPending } = useMutation({
    mutationFn: ({ redraw }: { redraw: boolean }) => requestPicture({ itemIds, redraw }),
    onSuccess: (_picture, { redraw }) => {
      // The saved outfits show their pictures too
      void queryClient.invalidateQueries({ queryKey: SAVED_OUTFITS });
      if (redraw) {
        void queryClient.invalidateQueries({ queryKey: OUTFIT_PICTURES });
      }
    },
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
