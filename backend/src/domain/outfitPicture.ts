import type { WardrobeItem } from './wardrobeItem';

export interface OutfitPicture {
  /** How the stored picture is referred to, like the photo of an item. */
  imageUrl: string;
  /** What the picture was drawn from. When it differs from the items now, the picture is out of date. */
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

/** One line per piece. The same items give the same text, in any order. */
export function describePieces(items: WardrobeItem[]): string {
  return [...items]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map(describePiece)
    .join('\n');
}

function describePiece(item: WardrobeItem): string {
  const type = [item.category, item.subCategory].filter(saysSomething).join(', ');
  const details = [...(item.colors ?? []).filter(saysSomething), ...looks(item)].join(', ');
  const description = item.description?.replace(/\s+/g, ' ').slice(0, MAX_DESCRIPTION_LENGTH);
  return [`- ${item.title} (${type}): ${details}.`, description].filter(Boolean).join(' ');
}

export function outfitPicturePrompt(items: WardrobeItem[]): string {
  // Told to leave outerwear open, the AI adds a coat to outfits that have none
  const layering = items.some(item => item.category === 'Outerwear')
    ? 'Leave the outerwear open, so that the pieces under it can be seen.'
    : 'This outfit has no coat or jacket.';

  return (
    'Studio product picture of one outfit on a full-length shop mannequin, plain matte light gray, with a smooth ' +
    'head that has no face or hair. Seen from the front, standing straight, whole from head to shoes. ' +
    'Plain light warm gray background and soft even light. No person, text or logo. ' +
    `Layer the pieces the way they would really be worn. ${layering}\n\n` +
    'The outfit is exactly the pieces below. Some notes name other clothes that a piece goes with, or occasions ' +
    `to wear it. Do not draw those.\n\n${describePieces(items)}`
  );
}
