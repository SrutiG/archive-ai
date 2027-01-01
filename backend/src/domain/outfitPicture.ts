import { describeBody, type BodyInPicture } from './bodyInPicture';
import { bodyOutline } from './bodyOutline';
import { hemPosition, isLegwear, isLongTop, isTooShortToTuck } from './hemPosition';
import { readLayerOrder } from './layerOrder';
import type { WornPiece } from './outfit';
import { describePersonInPicture, type OwnPhoto } from './ownPhoto';
import type { Figure } from './userProfile';
import type { WardrobeItem } from './wardrobeItem';

export interface OutfitPicture {
  /** How the stored picture is referred to, like the photo of an item. */
  imageUrl: string;
  /** From `describeSources`. When it differs from what it says now, the picture is out of date. */
  piecesDrawn: string;
}

/** What a picture has to show. */
export interface OutfitToDraw {
  pieces: WardrobeItem[];
  /** Who wears it. */
  figure: Figure;
  body: BodyInPicture;
  /** From `describeHair`. The mannequin has none without it. */
  hair?: string;
  /** What the stylist said about wearing their hair with this outfit. */
  hairTip?: string;
  /** Photos of the user, the full-length one first. With them, the outfit is drawn on the user and not on a mannequin. */
  ownPhotos?: OwnPhoto[];
  /** Why the stylist chose it. Often the only place that says how a piece is worn, such as back to front. */
  justification?: string;
  /** What the stylist said about wearing it, which the user reads next to the picture. */
  stylingSuggestions: string[];
  /** The pieces that are worn in an unusual way. */
  worn?: WornPiece[];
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
 * What makes a picture out of date when it changes: the details of the pieces, which photos, the person's body,
 * hair and own photos, and the styling suggestions. A piece's photo counts when its address is in `photoUrls`.
 */
export function describeSources(outfit: OutfitToDraw, photoUrls: string[]): string {
  const { pieces, body, hair, ownPhotos, stylingSuggestions } = outfit;
  const person = describeBody(body);
  const hairstyle = hairstyleOf(outfit);
  return [
    ...inFixedOrder(pieces).map(piece => [describePiece(piece), ...notesOn(piece, outfit)].join(' ')),
    photoUrls.length > 0 && `Photos: ${[...photoUrls].sort().join(' ')}`,
    person && `Body: ${person}`,
    hair && `Hair: ${hair}`,
    hairstyle && `Hairstyle: ${hairstyle}`,
    ownPhotos && `Drawn without tattoos on: ${ownPhotos.map(({ imageUrl }) => imageUrl).join(' ')}`,
    stylingSuggestions.length > 0 && `Styling: ${stylingSuggestions.join(' ')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Kinds of bottoms that the AI sometimes draws as plain pants, by a word in their name or type. Not chaps: they come
 * out right over jeans, and OpenAI refuses to draw them open with nothing under them.
 */
const NOTES_ON_BOTTOMS: [RegExp, string][] = [
  [
    /\b(overalls?|dungarees)\b/i,
    'These are pants with a bib joined to the front of the waist, which covers the chest and hangs from two shoulder ' +
      'straps. The bib and both straps go over the top and under any jacket, and have to be seen. Never draw plain pants.',
  ],
  [/\bpuffer\b/i, 'It is thickly padded, like a down jacket, with stitched rows across it that puff out. Never draw thin, flat fabric.'],
];

/** The start of the tip names the style and how it is made. The rest is why it goes with the outfit. */
const hairstyleOf = ({ hair, ownPhotos, hairTip }: OutfitToDraw): string | undefined =>
  hair || ownPhotos ? hairTip?.match(/^.*?[.!?](?=\s|$)|^.+$/s)?.[0] : undefined;

function kindNote({ category, subCategory, title }: WardrobeItem): string | undefined {
  return category === 'Bottoms' ? NOTES_ON_BOTTOMS.find(([kind]) => kind.test(`${subCategory} ${title}`))?.[1] : undefined;
}

/** What the picture gets wrong without being told. */
function notesOn(item: WardrobeItem, outfit: OutfitToDraw): string[] {
  const how = howWorn(item, outfit);
  // Pinned up or tied at the waist, a piece does not end where it usually does
  const length = how ? undefined : lengthNote(item, outfit.body);
  // The note on overalls puts the bib on the chest
  const kind = how && /\bbib\b/i.test(how) ? undefined : kindNote(item);
  return [kind, length, wornNote(item, outfit), closedNote(item, outfit), coveredNote(item, outfit)].filter(note => note !== undefined);
}

const typeOf = (item: WardrobeItem): string => [item.category, item.subCategory].filter(saysSomething).join(', ');

function describePiece(item: WardrobeItem): string {
  const details = [...(item.colors ?? []).filter(saysSomething), ...looks(item)].join(', ');
  const description = item.description?.replace(/\s+/g, ' ').slice(0, MAX_DESCRIPTION_LENGTH);
  return [`- ${item.title} (${typeOf(item)}): ${details}.`, description, isFlared(item) && FLARED_LEGS].filter(Boolean).join(' ');
}

/** Bootcut pants widen too little to need the note. */
const isFlared = ({ category, silhouettes = [] }: WardrobeItem): boolean =>
  category === 'Bottoms' && silhouettes.includes('flared-leg') && !silhouettes.includes('bootcut');

/** From the word alone, the AI draws legs that are wide from the hip down. */
const FLARED_LEGS =
  'Its legs are flared like bell-bottoms: close to the body on the hips and thighs, narrowest at the knees, and from there ' +
  'wider and wider down to the hem, which is about twice as wide as the knee. Never draw them straight, tapered, or wide from the hip down.';

function lengthNote(item: WardrobeItem, body: BodyInPicture): string | undefined {
  if (isTooShortToTuck(item)) {
    return 'It is cropped, so it hangs loose at its own short length and is never tucked in.';
  }
  const hem = hemPosition(item, body);
  return hem ? `On this person it ends ${hem}.` : undefined;
}

/** Even with the note on where it ends, the AI stops a long shirt at the hips. With this one, it draws one that ends just above the knees a little too short. */
function longTopNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  if (!isLongTop(item, outfit.body) || howWorn(item, outfit) || !outfit.pieces.some(isLegwear)) return undefined;
  return (
    'Unless it is tucked in, it is a long top that hangs over the pants: it covers the hips and the crotch, and it ends ' +
    'as low as this says, also when a shorter piece is worn over it.'
  );
}

/** A piece with what the picture would get wrong about it. `photoNumber` is the input image that shows it, if one does. */
export function describeDrawnPiece(item: WardrobeItem, outfit: OutfitToDraw, photoNumber?: number): string {
  // The words are left out for these: "combat boots" put laces on boots whose photo showed none
  const piece = photoNumber ? `- ${item.title} (${typeOf(item)}): the item in input image ${photoNumber}.` : describePiece(item);
  return [piece, ...notesOn(item, outfit), backToFrontNote(item, outfit), sleevesNote(item, outfit), longTopNote(item, outfit)].filter(Boolean).join(' ');
}

/** `withPhotos` are the pieces whose photos are sent along, in the order they are sent. The user's own photos or the outline of the body go after them. */
export function outfitPicturePrompt(outfit: OutfitToDraw, withPhotos: WardrobeItem[]): string {
  const { pieces, body, ownPhotos } = outfit;
  const hairstyle = hairstyleOf(outfit);
  const describe = (item: WardrobeItem) => {
    const place = withPhotos.indexOf(item);
    return describeDrawnPiece(item, outfit, place < 0 ? undefined : place + 1);
  };
  const photoRules =
    withPhotos.length > 0
      ? 'The input images that a piece names are photos of the real items. Copy each of those items exactly as its photo shows it: shape, ' +
        'length, color, material, closures, sole and hardware. Do not add laces, buckles or other parts that the ' +
        'photo does not show, even if the name suggests them. Take only that item from a photo, never a person, ' +
        'the background or other clothes. '
      : '';

  return (
    (ownPhotos ? describePersonInPicture({ ownPhotos, body, hairstyle }, withPhotos.length + 1) : describeMannequin(outfit)) +
    `${describeStyling(outfit)}${showsPantsUnderSkirt(pieces) ? PANTS_UNDER_SKIRT : ''}Layer the pieces the way they would really be worn, and leave none out. ${describeOuterwear(outfit)}\n\n` +
    'The outfit is exactly the pieces below. Some notes name other clothes that a piece goes with, or occasions ' +
    `to wear it. Do not draw those. ${photoRules}\n\n${inFixedOrder(pieces).map(describe).join('\n')}`
  );
}

function describeOuterwear(outfit: OutfitToDraw): string {
  const outerwear = outfit.pieces.filter(item => item.category === 'Outerwear');
  // Told to leave outerwear open, the AI adds a coat to outfits that have none
  if (outerwear.length === 0) return 'This outfit has no coat or jacket.';
  if (outerwear.some(item => closedNote(item, outfit))) return 'The outermost coat or jacket is closed.';
  const exception = outfit.worn?.length ? ', unless a note on a piece says that it is closed or worn over it' : '';
  return `Leave the outerwear open, so that the pieces under it can be seen${exception}.`;
}

function describeMannequin(outfit: OutfitToDraw): string {
  const { body, hair } = outfit;
  return (
    'Studio product picture of one outfit on a full-length shop mannequin, plain matte light gray, with a smooth ' +
    `head that has no face${hair ? '' : ' or hair'}. Seen from the front, standing straight, whole from head to shoes. ` +
    'Plain light warm gray background and soft even light. No person, text or logo. ' +
    `${describeMannequinBody(body)}${hair ? describeMannequinHair(hair, hairstyleOf(outfit)) : ''}`
  );
}

function describeMannequinBody(body: BodyInPicture): string {
  const person = describeBody(body);
  if (!person) {
    return '';
  }
  // Always the last one, so that the photos keep the numbers that the pieces refer to
  const outlineRules = bodyOutline(body)
    ? 'The last input image is not clothing. It is the outline of this mannequin, to scale. Keep its head size, its ' +
      'shoulder, waist, hip and leg widths, and the heights of its waist, crotch and knees exactly. Dress that figure, ' +
      'and turn it into the three-dimensional mannequin described here. High shoes go under its feet, and never make ' +
      'its legs longer or thinner. '
    : '';
  return (
    `The mannequin has the body of the person who will wear this: ${person}. Give the whole mannequin these ` +
    `proportions, not the usual slim shop shape, and let the clothes fit the way they would on this body. ${outlineRules}` +
    'Where a note says where a piece ends on this person, end it exactly there, even if its photo or name suggests otherwise. '
  );
}

/** Hair in front of the shoulders would hide necklines and jewelry. */
const describeMannequinHair = (hair: string, hairstyle = 'It falls behind the shoulders, so that it hides no clothes or jewelry.'): string =>
  `The mannequin wears natural, realistic hair: ${hair}. Show its real texture and volume, neat but not salon-perfect. ` +
  `${hairstyle} It goes under any hat or scarf on the head. The face stays blank. `;

/** The user reads these next to the picture, so a shirt that they tuck in has to be tucked in there too. */
function describeStyling(outfit: OutfitToDraw): string {
  const words = stylistWords(outfit);
  return words
    ? `The stylist said about this outfit: "${words}" Show every piece worn the way this says, even if it is unusual, ` +
        'such as which piece goes over which, and what is tucked in, open, rolled or back to front. This never adds a ' +
        'piece, and never changes the color, fabric or cut of one. '
    : '';
}

const stylistWords = ({ justification, stylingSuggestions }: OutfitToDraw): string =>
  [justification, ...stylingSuggestions].flatMap(text => (text ? asSentence(text) : [])).join(' ');

const asSentence = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

const figureIn = ({ ownPhotos }: OutfitToDraw): string => (ownPhotos ? 'person' : 'mannequin');

const howWorn = ({ id }: WardrobeItem, { worn = [] }: OutfitToDraw): string | undefined =>
  worn.find(({ itemId }) => itemId === id)?.how;

/** On the piece itself, because a photo otherwise wins over what the stylist says about the outfit. */
function wornNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  const how = howWorn(item, outfit);
  if (!how) return undefined;
  const notes = [
    TOP_BUTTONS_ONLY.test(how) && ONE_OPENING_BELOW,
    ['Tops', 'Outerwear'].includes(item.category) && ONE_ARM_IN.test(how) && ONE_BARE_SHOULDER,
    item.category === 'Outerwear' && TIED_BY_SLEEVES.test(how) && HANGS_FROM_THE_WAIST,
  ].filter(Boolean);
  return `On this ${figureIn(outfit)} it is worn like this, and not the way its photo or type suggests: ${asSentence(how)} ${notes.join('')}It may cover other pieces.`;
}

const OVER_CLOSED_OUTERWEAR = /\b(over|around|behind|front of|outside) (the|a|your) closed,?( [\w-]+){0,5} (coat|jacket|trench|parka|puffer|blazer)\b/i;

/** With a blazer under a coat, the coat. */
function outermost({ pieces, stylingSuggestions }: OutfitToDraw): WardrobeItem | undefined {
  const isOuterwear = ({ category }: WardrobeItem) => category === 'Outerwear';
  return readLayerOrder(stylingSuggestions, pieces).filter(isOuterwear).at(-1) ?? pieces.find(isOuterwear);
}

/** On the coat too. Told only on the belt or skirt that goes over it, the AI draws the coat open and puts them under it. */
function closedNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  if (item !== outermost(outfit) || howWorn(item, outfit)) return undefined;
  const over = outfit.pieces.filter(piece => OVER_CLOSED_OUTERWEAR.test(howWorn(piece, outfit) ?? ''));
  if (over.length === 0) return undefined;
  const coversIt = over.some(({ category }) => category === 'Bottoms') ? ', which hides it from the waist down' : '';
  return (
    'It is closed: its two front edges overlap and are fastened from the chest down to the hem, and nothing that is ' +
    `under it shows between them. On the outside of it, never under it, is the ${over.map(({ title }) => title).join(' and the ')}${coversIt}.`
  );
}

/**
 * On the coat and on each piece under it. Otherwise the AI gives the coat the sleeves of the blazer under it, or none, to
 * show them.
 */
function sleevesNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  if (howWorn(item, outfit) || !['Tops', 'Dresses', 'Outerwear'].includes(item.category)) return undefined;
  const coat = outermost(outfit);
  if (!coat || !hasLongSleeves(coat) || howWorn(coat, outfit)) {
    return hasLongSleeves(item) ? SLEEVES_COVER_BOTH_ARMS : undefined;
  }
  return item === coat
    ? 'Both arms are in its own long sleeves, of the same fabric as the rest of it, which cover the arms from the ' +
        'shoulders to the wrists, even if the stylist says that the sleeves under them show.'
    : `Its sleeves are inside the sleeves of the ${coat.title} and cannot be seen, apart from a cuff that is longer.`;
}

const hasLongSleeves = ({ silhouettes }: WardrobeItem): boolean => Boolean(silhouettes?.includes('long-sleeve'));

/** Otherwise the AI draws a bare arm where a shirt over it is worn with one arm out, or on the shoulders. */
const SLEEVES_COVER_BOTH_ARMS =
  'It has long sleeves, and both arms are in them. An arm that is outside of another piece is not bare: it shows this ' +
  'sleeve down to the wrist, unless the stylist says to roll or push it up.';

const isTop = ({ category }: WardrobeItem): boolean => category === 'Tops';

const GOES_OVER = /\b(over|on top of)\b/i;
const LEAVES_AN_OPENING = /shoulders|unbutton|undone|top three/i;

/** Whether it is worn over other tops where people do not expect it, and hides what is under it. */
function coversInAnotherWay(top: WardrobeItem, outfit: OutfitToDraw): boolean {
  const how = howWorn(top, outfit) ?? '';
  const isSeeThrough = top.sheerness === 'sheer' || top.sheerness === 'semi-sheer';
  return GOES_OVER.test(how) && !LEAVES_AN_OPENING.test(how) && !isSeeThrough;
}

/**
 * On the pieces under a top that is worn over them in another way. Told only on that top, the AI draws a shirt open over
 * a tee that goes over it, and leaves out what is under the shirt.
 */
function coveredNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  const tops = readLayerOrder(outfit.stylingSuggestions, outfit.pieces).filter(isTop);
  const place = tops.indexOf(item);
  const above = place < 0 ? [] : tops.slice(place + 1);
  if (!above.some(top => coversInAnotherWay(top, outfit))) return undefined;
  return [
    `It is under the ${above.map(({ title }) => title).join(' and the ')}.`,
    isShirt(item) && !howWorn(item, outfit) && CLOSED_SHIRT,
    'It is seen only where it reaches beyond what is over it, such as at the neck, the wrists or the hem. Show it there.',
  ]
    .filter(Boolean)
    .join(' ');
}

/** People file shirts under other types too, and a polo has a collar but no buttons down to the hem. */
const isShirt = ({ subCategory, silhouettes, title }: WardrobeItem): boolean =>
  subCategory === 'Button-Ups' || (/\bshirt\b/i.test(title) && Boolean(silhouettes?.includes('collared')));

const CLOSED_SHIRT =
  'It is buttoned from the chest down to the hem, so that its front is one closed piece of fabric, with only the collar ' +
  'open. Never draw it open like a jacket, also if its photo shows it open.';

const TOP_BUTTONS_ONLY = /\b(fasten|button|close)( up)?( only| just)?( at)?( the| its)? (top|first|upper|highest)\b|\bonly (the|its) (top|highest) button (closed|done|fastened)\b|\b(top|first|upper) \w+ buttons (done|fastened|closed)\b/i;

/** Told only which buttons are done, the AI draws the shirt open from top to bottom. */
const ONE_OPENING_BELOW =
  'Its two front edges meet and overlap on the chest, where it is buttoned, and only below that they part in an ' +
  'upside-down V down to the hem. ';

const ONE_ARM_IN = /\b(one|(your|the) (left|right)) arm (in\b|into|through|out\b)/i;

/** Otherwise the AI draws both sleeves with an arm in them. */
const ONE_BARE_SHOULDER =
  'It covers only one shoulder and one arm. The other shoulder and that whole arm are outside of it, and show only what ' +
  'is worn under it. On that side its edge passes under the armpit, and its empty sleeve is flat, with no arm in it, wherever it is wrapped or tucked. ';

const TIED_BY_SLEEVES = /\b(tie|tied)\b.*\bsleeves\b.*\bwaist\b|\b(tie|tied)\b.*\bwaist\b.*\bsleeves\b/i;

/** Otherwise the AI draws a coat on the shoulders and ties it at the waist as well. */
const HANGS_FROM_THE_WAIST =
  'It is not put on: its empty sleeves are the knot, and all of it hangs down from the waist. Nothing of it is on the ' +
  'shoulders, arms or chest, where only the other pieces are seen. ';

const BACK_TO_FRONT = /\bback[- ]to[- ]front\b|\bbackwards?\b|\breversed (shirt|button|cardigan)/i;

const buttonsDownTheFront = ({ subCategory, title }: WardrobeItem): boolean =>
  subCategory === 'Button-Ups' || /\bcardigan\b/i.test(title);

/** On the piece itself, because the AI otherwise copies the buttons from its photo. */
function backToFrontNote(item: WardrobeItem, outfit: OutfitToDraw): string | undefined {
  const words = howWorn(item, outfit) ?? (buttonsDownTheFront(item) ? stylistWords(outfit) : '');
  return BACK_TO_FRONT.test(words)
    ? `It is worn back to front, so its buttons and neck opening are on the back of the ${figureIn(outfit)} and cannot be seen. ` +
        'The front is its plain back panel, one closed piece of fabric from the neck to the hem, with no opening. It covers ' +
        'what is under it, which only shows as far as the fabric is see-through. A photo shows the side that is now ' +
        'behind: take only the color, fabric and fit from it.'
    : undefined;
}

/** The AI sometimes leaves the pants out. */
const PANTS_UNDER_SKIRT =
  'Two bottoms are worn together: the pants first, and the skirt over them. Both have to be seen, with ' +
  'the legs of the pants showing below the hem of the skirt. ';

const LENGTHS_THAT_HIDE_PANTS = ['maxi', 'floor-length', 'full-length'];
const PANTS = ['Pants', 'Jeans', 'Joggers', 'Leggings'];

function showsPantsUnderSkirt(pieces: WardrobeItem[]): boolean {
  const skirt = pieces.find(({ subCategory }) => subCategory === 'Skirt');
  const hidesPants = (skirt?.silhouettes ?? []).some(silhouette => LENGTHS_THAT_HIDE_PANTS.includes(silhouette));
  return skirt !== undefined && !hidesPants && pieces.some(({ subCategory }) => PANTS.includes(subCategory ?? ''));
}
