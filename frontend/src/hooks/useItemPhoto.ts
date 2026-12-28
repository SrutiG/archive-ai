import { useEffect, useState } from 'react';
import { doesPhotoOpen } from '../utils/photoLoading';

export type ItemPhoto = ReturnType<typeof useItemPhoto>;

/** The photo of an item in a form: the saved one, a new one that replaces it, or none. */
export function useItemPhoto(savedUrl?: string) {
  const [savedPreview, setSavedPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [shopPhotoUrl, setShopPhotoUrl] = useState<string | null>(null);
  const [isSavedPhotoRemoved, setIsSavedPhotoRemoved] = useState(false);

  const isNew = file !== null || shopPhotoUrl !== null;

  // Some saved links are broken, so a saved photo is shown only once it is known to open
  useEffect(() => {
    if (!savedUrl) return;
    let isCurrent = true;
    void doesPhotoOpen(savedUrl).then(doesOpen => {
      if (isCurrent && doesOpen) {
        setSavedPreview(savedUrl);
      }
    });
    return () => {
      isCurrent = false;
      setSavedPreview(null);
    };
  }, [savedUrl]);

  const choose = (chosen: File) => {
    setFile(chosen);
    setShopPhotoUrl(null);
    const reader = new FileReader();
    reader.onload = () => setFilePreview(reader.result as string);
    reader.readAsDataURL(chosen);
  };

  const chooseFromShop = (url: string) => {
    setFile(null);
    setFilePreview(null);
    setShopPhotoUrl(url);
  };

  const remove = () => {
    if (!isNew) {
      setIsSavedPhotoRemoved(true);
    }
    setFile(null);
    setFilePreview(null);
    setShopPhotoUrl(null);
  };

  return {
    file,
    shopPhotoUrl,
    isNew,
    preview: filePreview ?? shopPhotoUrl ?? (isSavedPhotoRemoved ? null : savedPreview),
    hasSavedPhoto: Boolean(savedUrl),
    isSavedPhotoRemoved,
    hasChanges: isNew || isSavedPhotoRemoved,
    choose,
    chooseFromShop,
    remove,
  };
}
