const KEY = 'archive-added-from-photo';

/** Whether to show how one photo becomes many pieces. Kept in the browser, because seeing it again does no harm. */
export const needsPhotoExample = (): boolean => localStorage.getItem(KEY) === null;

/** Call once the user has added pieces from a photo, and so knows how it works. */
export const retirePhotoExample = (): void => localStorage.setItem(KEY, 'true');
