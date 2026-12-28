/** Longer than a slow shop takes. A photo that takes longer may still arrive, so it counts as one that opens. */
const TIMEOUT_MS = 6_000;

/**
 * Whether the browser can show a photo. The server cannot tell, because many shops refuse it.
 * Some dead links lead to a 1x1 placeholder, which counts as no photo.
 */
export function doesPhotoOpen(url: string): Promise<boolean> {
  return new Promise(resolve => {
    const image = new Image();
    const timer = setTimeout(() => resolve(true), TIMEOUT_MS);
    const answer = (doesOpen: boolean) => {
      clearTimeout(timer);
      resolve(doesOpen);
    };
    image.onload = () => answer(image.width > 1 && image.height > 1);
    image.onerror = () => answer(false);
    // Some shops refuse photos to other sites, which they recognize by the referrer
    image.referrerPolicy = 'no-referrer';
    image.src = url;
  });
}
