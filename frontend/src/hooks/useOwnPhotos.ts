import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiUpload } from '../utils/api';
import { reportFailure } from '../utils/errorReports';
import { inTurns } from '../utils/inTurns';
import { preparePhoto } from '../utils/preparePhoto';
import { readJson } from '../utils/readJson';
import { requireSuccess } from '../utils/requireSuccess';
import { OUTFIT_PICTURES } from './useOutfitPicture';
import { SAVED_OUTFITS } from './useSavedOutfits';

export type OwnPhotoKind = 'full-length' | 'face';

export interface OwnPhoto {
  id: string;
  kind: OwnPhotoKind;
  /** Missing when the file cannot be opened right now. */
  imageUrl?: string;
}

interface OwnPhotos {
  photos: OwnPhoto[];
  /** How many pictures of outfits were made from them. */
  pictureCount: number;
}

const OWN_PHOTOS = ['own photos'];
const PATH = '/api/user/photos';

async function upload(kind: OwnPhotoKind, original: File): Promise<void> {
  const photo = await preparePhoto(original).catch(() => {
    throw new Error("This browser couldn't open that photo. Try a JPEG or PNG.");
  });
  const form = new FormData();
  form.append('kind', kind);
  form.append('photo', photo);
  await requireSuccess(apiUpload(PATH, form), 'Failed to save your photo');
}

/** The user's photos of themselves, for seeing outfits on their own body. */
export function useOwnPhotos() {
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({
    queryKey: OWN_PHOTOS,
    queryFn: () => readJson<OwnPhotos>(apiGet(PATH)),
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  const save = async (change: () => Promise<unknown>) => {
    setIsSaving(true);
    setError(undefined);
    try {
      await change();
    } catch (failure) {
      reportFailure('Could not change the photos of the user', failure);
      setError(failure instanceof Error ? failure.message : 'Failed to save your photo');
    } finally {
      // Also after a failure, because some of the photos may be saved. Which pictures the app shows depends on them
      const changed = [OWN_PHOTOS, OUTFIT_PICTURES, SAVED_OUTFITS];
      await Promise.all(changed.map(queryKey => queryClient.invalidateQueries({ queryKey })));
      setIsSaving(false);
    }
  };

  return {
    ownPhotos: data,
    loadFailed: isError,
    reload: refetch,
    isSaving,
    error,
    /** One at a time, because the server has little memory for opening photos. */
    add: (kind: OwnPhotoKind, photos: File[]) => save(() => inTurns(photos, photo => upload(kind, photo), 1)),
    remove: (id: string) => save(() => requireSuccess(apiDelete(`${PATH}/${id}`), 'Failed to delete your photo')),
    removePictures: () => save(() => requireSuccess(apiDelete(`${PATH}/pictures`), 'Failed to delete the pictures of you')),
  };
}
