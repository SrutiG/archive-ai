import { describeBody, type BodyInPicture } from './bodyInPicture';

/** How many the user can have of each kind. Each photo adds almost a cent to every picture of them. */
export const MAX_OWN_PHOTOS = { 'full-length': 1, face: 4 } as const;
export type OwnPhotoKind = keyof typeof MAX_OWN_PHOTOS;

/** A photo of the user, to see outfits on their own body. */
export interface OwnPhoto {
  id: string;
  kind: OwnPhotoKind;
  /** How the stored photo is referred to, like the photo of an item. */
  imageUrl: string;
}

interface PersonToDraw {
  /** The full-length one first. */
  ownPhotos: OwnPhoto[];
  body: BodyInPicture;
  /** How the hair is worn with this outfit. As it is in the photos when empty. */
  hairstyle?: string;
}

/** `firstImage` is the number of the full-length photo among the images that are sent. */
export function describePersonInPicture({ ownPhotos, body, hairstyle }: PersonToDraw, firstImage: number): string {
  const person = describeBody(body);
  return (
    `Realistic full-length photo of one real person wearing one outfit, for their own wardrobe app. ${describeOwnPhotos(ownPhotos.length - 1, firstImage)}${describeOwnHair(ownPhotos.length - 1, firstImage, hairstyle)}` +
    'It must be recognizably the same person: keep their face, age, skin tone, skin texture, hair color and curl, ' +
    'tattoos, and the build of their body exactly as in those photos. Do not beautify, slim, lengthen, smooth or ' +
    `lighten anything, and add no makeup. ${SLEEVES_HIDE_TATTOOS}${HONEST_FIT}` +
    'Take nothing else from those photos: not their clothes, jewelry, what they carry, or the room. ' +
    'They stand straight and relaxed, arms at their sides, facing the camera with a calm expression, seen from the ' +
    'front at waist height, whole from head to shoes. Plain light warm gray background and soft even light. No text or logo. ' +
    `${person ? `Their body: ${person}. ` : ''}Keep their real proportions, and never make the legs longer or thinner. ` +
    'Where a note says where a piece ends on this person, end it exactly there, even if its photo or name suggests otherwise. '
  );
}

function describeOwnPhotos(faceCount: number, firstImage: number): string {
  if (faceCount === 0) {
    return `Input image ${firstImage} shows them. `;
  }
  const faces =
    faceCount === 1
      ? `input image ${firstImage + 1} shows their face and hair closely`
      : `input images ${firstImage + 1} to ${firstImage + faceCount} show the face and hair of the same person closely, from different angles`;
  return `Input image ${firstImage} shows their whole body, and ${faces}. `;
}

function describeOwnHair(faceCount: number, firstImage: number, hairstyle: string | undefined): string {
  const photo = `input image ${faceCount === 0 ? firstImage : firstImage + 1}`;
  return hairstyle
    ? `Their hair has the color, curl, thickness and length that it has in ${photo}, but is worn like this: ${hairstyle} `
    : `Their hair is as in ${photo}, and falls behind the shoulders where it would hide the clothes. `;
}

/** Told only to keep tattoos, the AI cuts sleeves open to show them. */
const SLEEVES_HIDE_TATTOOS =
  'Dress them first, with every sleeve whole and at its full length on both arms. A tattoo that is under a sleeve is ' +
  'hidden by it: never shorten, roll up, cut open or make a sleeve see-through to show it. Only where an arm is bare ' +
  'anyway, its tattoo is there, on the same arm and at the same place. ';

/** Otherwise the AI shortens and smooths clothes until they flatter. */
const HONEST_FIT =
  'They use this picture to decide whether the outfit works on them, so it has to be honest and not flattering. Show every ' +
  'piece at its real length and width on this body. Where a layer is thick, long or stiff, it bunches, creases, sticks out ' +
  'or looks bulky, also under a tighter piece. Never shorten, slim or smooth a piece to make the outfit look better. ';
