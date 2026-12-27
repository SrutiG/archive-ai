import type { WardrobeItem } from './wardrobeItem';

export interface OutfitPicture {
  /** How the stored picture is referred to, like the photo of an item. */
  imageUrl: string;
  /** From `describeSources`. When it differs from the items now, the picture is out of date. */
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
 * Everything a picture is drawn from: the details of the pieces, and which photos. The same items give the
 * same text until one of them changes. A piece's photo counts when its address is in `photoUrls`.
 */
export function describeSources(items: WardrobeItem[], photoUrls: string[]): string {
  const pieces = inFixedOrder(items).map(describePiece);
  return photoUrls.length > 0 ? [...pieces, `Photos: ${[...photoUrls].sort().join(' ')}`].join('\n') : pieces.join('\n');
}

const typeOf = (item: WardrobeItem): string => [item.category, item.subCategory].filter(saysSomething).join(', ');

function describePiece(item: WardrobeItem): string {
  const details = [...(item.colors ?? []).filter(saysSomething), ...looks(item)].join(', ');
  const description = item.description?.replace(/\s+/g, ' ').slice(0, MAX_DESCRIPTION_LENGTH);
  return [`- ${item.title} (${typeOf(item)}): ${details}.`, description].filter(Boolean).join(' ');
}

/** `withPhotos` are the pieces whose photos are sent along, in the order they are sent. */
export function outfitPicturePrompt(items: WardrobeItem[], withPhotos: WardrobeItem[] = []): string {
  // Told to leave outerwear open, the AI adds a coat to outfits that have none
  const layering = items.some(item => item.category === 'Outerwear')
    ? 'Leave the outerwear open, so that the pieces under it can be seen.'
    : 'This outfit has no coat or jacket.';

  // The words are left out for these: "combat boots" put laces on boots whose photo showed none
  const describe = (item: WardrobeItem) => {
    const photoNumber = withPhotos.indexOf(item) + 1;
    return photoNumber > 0
      ? `- ${item.title} (${typeOf(item)}): the item in input image ${photoNumber}.`
      : describePiece(item);
  };
  const photoRules =
    withPhotos.length > 0
      ? 'Input images are photos of the real items. Copy each of those items exactly as its photo shows it: shape, ' +
        'length, color, material, closures, sole and hardware. Do not add laces, buckles or other parts that the ' +
        'photo does not show, even if the name suggests them. Take only that item from a photo, never a person, ' +
        'the background or other clothes. '
      : '';

  return (
    'Studio product picture of one outfit on a full-length shop mannequin, plain matte light gray, with a smooth ' +
    'head that has no face or hair. Seen from the front, standing straight, whole from head to shoes. ' +
    'Plain light warm gray background and soft even light. No person, text or logo. ' +
    `Layer the pieces the way they would really be worn. ${layering}\n\n` +
    'The outfit is exactly the pieces below. Some notes name other clothes that a piece goes with, or occasions ' +
    `to wear it. Do not draw those. ${photoRules}\n\n${inFixedOrder(items).map(describe).join('\n')}`
  );
}
