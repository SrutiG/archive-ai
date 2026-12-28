import { describeBody, type BodyInPicture } from './bodyInPicture';
import { hemPosition } from './hemPosition';
import type { WardrobeItem } from './wardrobeItem';

export interface OutfitPicture {
  /** How the stored picture is referred to, like the photo of an item. */
  imageUrl: string;
  /** From `describeSources`. When it differs from what it says now, the picture is out of date. */
  piecesDrawn: string;
}

/** Descriptions can be thousands of characters, and what an item looks like comes first. */
const MAX_DESCRIPTION_LENGTH = 300;

/** Every form and detail list offers "other", which says nothing about how a piece looks. */
const saysSomething = <T extends string>(value: T | undefined): value is T => Boolean(value) && value !== 'other';

const looks = (item: WardrobeItem): string[] =>
  [...(item.fabrics ?? []), ...(item.silhouettes ?? []), item.pattern, item.fit, item.sheerness].filter(saysSomething);

/** A piece needs a color, and a description or one more detail. Without them the picture would be a guess. */
export function canBeDrawn(item: WardrobeItem): boolean {
  const hasColor = (item.colors ?? []).some(saysSomething);
  return hasColor && (Boolean(item.description) || looks(item).length > 0);
}

/** The pieces in an order that does not depend on how the outfit lists them. */
export const inFixedOrder = (items: WardrobeItem[]): WardrobeItem[] => [...items].sort((a, b) => (a.id < b.id ? -1 : 1));

/**
 * Everything a picture is drawn from: the details of the pieces, which photos, and the person's body. It stays the
 * same until one of them changes. A piece's photo counts when its address is in `photoUrls`.
 */
export function describeSources(items: WardrobeItem[], photoUrls: string[], body: BodyInPicture): string {
  const person = describeBody(body);
  return [
    ...inFixedOrder(items).map(piece => [describePiece(piece), lengthNote(piece, body)].filter(Boolean).join(' ')),
    photoUrls.length > 0 && `Photos: ${[...photoUrls].sort().join(' ')}`,
    person && `Body: ${person}`,
  ]
    .filter(Boolean)
    .join('\n');
}

const typeOf = (item: WardrobeItem): string => [item.category, item.subCategory].filter(saysSomething).join(', ');

function describePiece(item: WardrobeItem): string {
  const details = [...(item.colors ?? []).filter(saysSomething), ...looks(item)].join(', ');
  const description = item.description?.replace(/\s+/g, ' ').slice(0, MAX_DESCRIPTION_LENGTH);
  return [`- ${item.title} (${typeOf(item)}): ${details}.`, description].filter(Boolean).join(' ');
}

function lengthNote(item: WardrobeItem, { heightInInches }: BodyInPicture): string | undefined {
  const hem = heightInInches && hemPosition(item, heightInInches);
  return hem ? `On this person it ends ${hem}.` : undefined;
}

/** `withPhotos` are the pieces whose photos are sent along, in the order they are sent. */
export function outfitPicturePrompt(items: WardrobeItem[], withPhotos: WardrobeItem[], body: BodyInPicture): string {
  // Told to leave outerwear open, the AI adds a coat to outfits that have none
  const layering = items.some(item => item.category === 'Outerwear')
    ? 'Leave the outerwear open, so that the pieces under it can be seen.'
    : 'This outfit has no coat or jacket.';

  // The words are left out for these: "combat boots" put laces on boots whose photo showed none
  const describe = (item: WardrobeItem) => {
    const photoNumber = withPhotos.indexOf(item) + 1;
    const piece =
      photoNumber > 0 ? `- ${item.title} (${typeOf(item)}): the item in input image ${photoNumber}.` : describePiece(item);
    return [piece, lengthNote(item, body)].filter(Boolean).join(' ');
  };
  const photoRules =
    withPhotos.length > 0
      ? 'Input images are photos of the real items. Copy each of those items exactly as its photo shows it: shape, ' +
        'length, color, material, closures, sole and hardware. Do not add laces, buckles or other parts that the ' +
        'photo does not show, even if the name suggests them. Take only that item from a photo, never a person, ' +
        'the background or other clothes. '
      : '';

  const person = describeBody(body);
  const bodyRules = person
    ? `The mannequin has the body of the person who will wear this: ${person}. Give the whole mannequin these ` +
      'proportions, not the usual slim shop shape, and let the clothes fit the way they would on this body. Where a ' +
      'note says where a piece ends on this person, end it exactly there, even if its photo or name suggests otherwise. '
    : '';

  return (
    'Studio product picture of one outfit on a full-length shop mannequin, plain matte light gray, with a smooth ' +
    'head that has no face or hair. Seen from the front, standing straight, whole from head to shoes. ' +
    'Plain light warm gray background and soft even light. No person, text or logo. ' +
    `${bodyRules}Layer the pieces the way they would really be worn. ${layering}\n\n` +
    'The outfit is exactly the pieces below. Some notes name other clothes that a piece goes with, or occasions ' +
    `to wear it. Do not draw those. ${photoRules}\n\n${inFixedOrder(items).map(describe).join('\n')}`
  );
}
