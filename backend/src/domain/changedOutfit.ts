import { readLayerOrder, describeLayerOrder } from './layerOrder';
import type { WornPiece } from './outfit';
import { describeDrawnPiece, inFixedOrder, type OutfitToDraw } from './outfitPicture';
import type { WardrobeItem } from './wardrobeItem';

/** What the stylist said about an outfit. */
interface Notes {
  justification?: string;
  stylingSuggestions: string[];
  worn?: WornPiece[];
  hairTip?: string;
}

/** What the user did to an outfit. */
export interface PieceChanges {
  takenOff: WardrobeItem[];
  added: WardrobeItem[];
}

export const compareOutfits = (before: WardrobeItem[], after: WardrobeItem[]): PieceChanges => {
  const has = (pieces: WardrobeItem[], { id }: WardrobeItem) => pieces.some(piece => piece.id === id);
  return {
    takenOff: before.filter(piece => !has(after, piece)),
    added: after.filter(piece => !has(before, piece)),
  };
};

const wordsIn = (text = ''): string[] => text.toLowerCase().match(/\p{L}+/gu) ?? [];

/** The stylist often shortens a title to its last word, such as "the shirt". */
const wordsFor = ({ title, subCategory }: WardrobeItem): string[] =>
  wordsIn(`${title} ${subCategory ?? ''}`).filter(word => word.length > 2).map(toSingular);

const toSingular = (word: string): string => word.replace(/(?<=[^s])s$/, '');

/** What the stylist said about the outfit before, without what no longer holds for the pieces that it has after. */
export function keepNotesThatFit(notes: Notes, before: WardrobeItem[], after: WardrobeItem[]): Notes {
  const { takenOff, added } = compareOutfits(before, after);
  const wordsOfOthers = new Set(after.flatMap(wordsFor));
  const goneWords = takenOff.flatMap(wordsFor).filter(word => !wordsOfOthers.has(word));
  const fits = (text: string) =>
    !takenOff.some(({ title }) => text.includes(title)) && !wordsIn(text).some(word => goneWords.includes(toSingular(word)));
  const { justification, stylingSuggestions, worn, hairTip } = notes;

  return {
    justification: justification && fits(justification) ? justification : undefined,
    stylingSuggestions: [...stylingSuggestions.filter(fits), ...layerOrderAfter(stylingSuggestions, before, { takenOff, added })],
    worn: worn?.filter(({ itemId, how }) => after.some(({ id }) => id === itemId) && fits(how)),
    hairTip: hairTip && fits(hairTip) ? hairTip : undefined,
  };
}

const canBeALayer = ({ category }: WardrobeItem): boolean => ['Tops', 'Dresses', 'Outerwear'].includes(category);

/** The order without the pieces that are gone. Nobody knows where a new layer goes, so then there is none. */
function layerOrderAfter(stylingSuggestions: string[], before: WardrobeItem[], { takenOff, added }: PieceChanges): string[] {
  const order = readLayerOrder(stylingSuggestions, before);
  const left = order.filter(piece => !takenOff.includes(piece));
  const isStillTold = left.length === order.length;
  return isStillTold || left.length < 2 || added.some(canBeALayer) ? [] : [describeLayerOrder(left)];
}

const listPieces = (pieces: WardrobeItem[]): string => inFixedOrder(pieces).map(({ title, category }) => `- ${title} (${category})`).join('\n');

/**
 * Changes only some pieces of a picture that exists, which is input image 1. `withPhotos` are the added pieces whose
 * photos are sent along after it, in that order.
 */
export function changedPicturePrompt(outfit: OutfitToDraw, { takenOff, added }: PieceChanges, withPhotos: WardrobeItem[]): string {
  const wearer = outfit.ownPhotos ? 'person' : 'mannequin';
  const kept = outfit.pieces.filter(piece => !added.includes(piece));
  const describeAdded = (piece: WardrobeItem) => {
    const place = withPhotos.indexOf(piece);
    return describeDrawnPiece(piece, outfit, place < 0 ? undefined : place + 2);
  };
  return [
    `Edit input image 1, a picture of a ${wearer} in an outfit. Change only the clothes named here. Everything else stays exactly ` +
      `as it is: the ${wearer}'s face or head, hair, body, size and pose, the light, the plain background and the framing.`,
    takenOff.length > 0 &&
      `Take these off completely, so that nothing of them is left:\n${listPieces(takenOff)}\nWhere they were, show what is under ` +
        `them: the pieces that stay, complete and as they would really look there, or the ${wearer}'s own body.`,
    added.length > 0 &&
      `Put these on, the way they would really be worn with the rest:\n${inFixedOrder(added).map(describeAdded).join('\n')}`,
    withPhotos.length > 0 &&
      'The other input images are photos of the real items. Copy each of those items exactly as its photo shows it: shape, length, ' +
        'color, material, closures, sole and hardware. Take only that item from a photo, never a person, the background or other clothes.',
    kept.length > 0 &&
      `These stay, with the same shape, color, length and place:\n${listPieces(kept)}`,
    'The outfit is then exactly the pieces that stay and the ones put on. Add no other clothes, text or logo.',
  ]
    .filter(Boolean)
    .join('\n\n');
}
