/** A part of a photo, in shares of its width and height. */
export interface PhotoArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

const WHOLE_PHOTO: PhotoArea = { left: 0, top: 0, width: 1, height: 1 };
/** The server keeps no more than this, so a phone photo is made smaller before it is sent. */
const MAX_SIDE = 2_048;
const QUALITY = 0.9;

/** Makes a JPEG of a photo, or of one part of it. Throws when this browser cannot open the photo. */
export async function preparePhoto(original: File, area = WHOLE_PHOTO): Promise<File> {
  const photo = await createImageBitmap(original);
  const width = photo.width * area.width;
  const height = photo.height * area.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d')!;
  // JPEG has no see-through parts, and would turn them black
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(photo, photo.width * area.left, photo.height * area.top, width, height, 0, 0, canvas.width, canvas.height);
  photo.close();

  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
  if (!jpeg) {
    throw new Error('The browser could not save the photo');
  }
  return new File([jpeg], original.name.replace(/(\.\w+)?$/, '.jpg'), { type: 'image/jpeg' });
}
