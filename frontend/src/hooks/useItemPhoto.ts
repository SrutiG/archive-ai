import { useEffect, useState } from 'react';

export type ItemPhoto = ReturnType<typeof useItemPhoto>;

/** The photo of an item in a form: the saved one, a new one that replaces it, or none. */
export function useItemPhoto(savedUrl?: string) {
  const [savedPreview, setSavedPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isSavedPhotoRemoved, setIsSavedPhotoRemoved] = useState(false);

  // Some saved links are broken, or lead to a 1x1 placeholder, so a saved photo is shown only once it has loaded
  useEffect(() => {
    if (!savedUrl) return;
    const image = new Image();
    image.onload = () => {
      if (image.width > 1 && image.height > 1) {
        setSavedPreview(savedUrl);
      }
    };
    image.src = savedUrl;
    return () => {
      image.onload = null;
      setSavedPreview(null);
    };
  }, [savedUrl]);

  const choose = (chosen: File) => {
    setFile(chosen);
    const reader = new FileReader();
    reader.onload = () => setFilePreview(reader.result as string);
    reader.readAsDataURL(chosen);
  };

  const remove = () => {
    if (!file) {
      setIsSavedPhotoRemoved(true);
    }
    setFile(null);
    setFilePreview(null);
  };

  return {
    file,
    preview: filePreview ?? (isSavedPhotoRemoved ? null : savedPreview),
    hasSavedPhoto: Boolean(savedUrl),
    isSavedPhotoRemoved,
    hasChanges: file !== null || isSavedPhotoRemoved,
    choose,
    remove,
  };
}
