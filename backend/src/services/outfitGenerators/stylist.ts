import { arrayOf, NULLABLE_STRING, objectSchema, requestJson, STRING } from '../../aiClient';
import { AI_FEATURES } from '../../aiConfig';
import type { WardrobeItem, WornPiece } from '../../domain';
import { isFreezing, saysToOpenTheCoat } from '../../domain/coldWeather';
import { describeLayerOrder } from '../../domain/layerOrder';
import { mentionsMissingPants } from '../../domain/outfitChecks';
import { type GeneratedOutfit, type OutfitBrief, OutfitGenerator, type OutfitSet } from './outfitGenerator';
import { buildStylistMessages } from './stylistPrompt';
import { explainWorn } from './waysToWear';

interface Tip {
  /** The numbers of the pieces that it mentions. */
  about: number[];
  tip: string;
}

interface AnsweredOutfit {
  worn?: Array<{ item: number; how: string }>;
  /** What is on the upper body, from the skin outwards. */
  layers?: number[];
  items: number[];
  reason: string;
  tips: Tip[];
  hairstyle?: string | null;
  hairTip?: string | null;
}

interface OutfitAnswer {
  fahrenheit: number | null;
  outfits: AnsweredOutfit[];
}

const ANSWER_SCHEMA = objectSchema({
  // First, so that the AI settles on the weather before it dresses anyone
  fahrenheit: { type: ['integer', 'null'] },
  // The idea is unused here. Without it before the items, the AI makes bold outfits as safe as any other
  outfits: arrayOf(
    objectSchema({
      idea: STRING,
      // Before the items and the tips, so that they are chosen to go with it
      worn: arrayOf(objectSchema({ item: { type: 'integer' }, how: STRING })),
      // Before the items too, or a layer that the AI has in mind is missing from them
      layers: arrayOf({ type: 'integer' }),
      items: arrayOf({ type: 'integer' }),
      reason: STRING,
      // The item numbers come first, so that the AI looks up what it is about to mention
      tips: arrayOf(objectSchema({ about: arrayOf({ type: 'integer' }), tip: STRING })),
      // Last, because it has to suit the hat, the collar and what is worn on the head
      // Named before the tip, or most outfits of a set get the same one
      hairstyle: NULLABLE_STRING,
      hairTip: NULLABLE_STRING,
    })
  ),
});

/** Shows the AI the whole wardrobe and the user's own words, and asks for all outfits in one go. */
export class StylistGenerator extends OutfitGenerator {
  readonly model: string;

  /** The feature decides the model. The prompt is the same for each. */
  constructor(private readonly feature: 'outfitStylist' | 'strongOutfitStylist') {
    super();
    this.model = AI_FEATURES[feature].model;
  }

  protected async suggestOutfits(brief: OutfitBrief, count: number, isFirstTry: boolean): Promise<OutfitSet> {
    const { fahrenheit, outfits } = await requestJson<OutfitAnswer>(
      this.feature,
      ANSWER_SCHEMA,
      buildStylistMessages(brief, count, isFirstTry)
    );
    const warm = fahrenheit !== null && isFreezing(fahrenheit) ? outfits.map(keepCoatClosed) : outfits;
    const usable = warm.flatMap(outfit => readOutfit(outfit, brief.wardrobe) ?? []);
    return { outfits: usable, fahrenheit: fahrenheit ?? null };
  }
}

/** The AI likes to show the layers, also when that lets the cold in. */
const keepCoatClosed = (outfit: AnsweredOutfit): AnsweredOutfit => (
  { ...outfit, tips: outfit.tips.filter(({ tip }) => !saysToOpenTheCoat(tip)) }
);

function readOutfit({ worn = [], layers = [], items: numbers, reason, tips, hairstyle, hairTip }: AnsweredOutfit, wardrobe: WardrobeItem[]): GeneratedOutfit | null {
  const wornNumbers = worn.map(({ item }) => item);
  const allNumbers = [...numbers, ...wornNumbers, ...layers];
  const items = findItems(allNumbers, wardrobe);
  if (!items) return null;
  // The AI planned the outfit around pants and forgot to list them, so no other check can see them
  if ([reason, ...worn.map(({ how }) => how)].some(note => mentionsMissingPants(note, items))) return null;

  const itemAt = (number: number) => wardrobe[number - 1];
  const wornPieces = worn.map(({ item, how }) => ({ itemId: itemAt(item).id, how }));
  // The AI may give a piece in "worn" a second tip that says something else, or mention a piece that it left out
  const canBeFollowed = ({ about }: Tip) =>
    about.length > 0 && about.every(number => allNumbers.includes(number) && !wornNumbers.includes(number));
  return {
    items,
    worn: wornPieces,
    reason,
    tips: [
      // First, because without them the person would not know that a piece is worn in another way
      ...explainWorn(worn.map(({ item, how }) => ({ item: itemAt(item), how }))),
      ...describeLayers([...new Set(layers)].map(itemAt), items, wornPieces),
      ...tips.filter(canBeFollowed).map(({ tip }) => tip),
    ],
    hairTip: hairstyle && hairTip ? `${hairstyle.charAt(0).toUpperCase()}${hairstyle.slice(1)}: ${hairTip.trim()}` : undefined,
  };
}

const isOnUpperBody = ({ category }: WardrobeItem): boolean => ['Tops', 'Dresses', 'Outerwear'].includes(category);

/** Tied at the waist, knotted across the body, or turned into a halter, a cape or a skirt, a piece is not a layer. */
const IS_TIED_ON =
  /\b(diagonal(ly)?|across (the|your) body|cummerbund|wide band|overskirt|halter|strapless|poncho|(as|like) an? (\w+ )?(cape|hood|skirt)|under (the|your) arms|across (the|your) chest|(around|over) (the|your) (waist|hips|shoulders)|(tie|tied|knot|knotted)\b.*\b(sleeves|waist))\b/i;

/** Written here and not by the AI, which leaves out a layer or says two things about the same one. */
function describeLayers(layers: WardrobeItem[], items: WardrobeItem[], worn: WornPiece[]): string[] {
  const isTiedOn = ({ id }: WardrobeItem) => worn.some(({ itemId, how }) => itemId === id && IS_TIED_ON.test(how));
  const putOn = layers.filter(item => isOnUpperBody(item) && !isTiedOn(item));
  // Without one of the tops, the order would be wrong
  const isIncomplete = items.some(item => item.category === 'Tops' && !isTiedOn(item) && !layers.includes(item));
  const hasOneUnderACoat = putOn.length === 2 && putOn[1].category === 'Outerwear';
  return isIncomplete || putOn.length < 2 || hasOneUnderACoat ? [] : [describeLayerOrder(putOn)];
}

/** Returns null if a number is not in the wardrobe, because the outfit was planned around that item. */
function findItems(numbers: number[], wardrobe: WardrobeItem[]): WardrobeItem[] | null {
  const items = [...new Set(numbers)].map(number => wardrobe[number - 1]);
  return items.every(Boolean) ? items : null;
}
