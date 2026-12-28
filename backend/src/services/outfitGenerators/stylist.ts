import { arrayOf, objectSchema, requestJson, STRING } from '../../aiClient';
import { AI_FEATURES } from '../../aiConfig';
import type { WardrobeItem } from '../../domain';
import { type OutfitBrief, OutfitGenerator, type OutfitSet } from './outfitGenerator';
import { buildStylistMessages } from './stylistPrompt';

interface OutfitAnswer {
  fahrenheit: number | null;
  outfits: Array<{ items: number[]; reason: string; tips: string[] }>;
}

const ANSWER_SCHEMA = objectSchema({
  // First, so that the AI settles on the weather before it dresses anyone
  fahrenheit: { type: ['integer', 'null'] },
  // Unused here, like each idea below. Without choosing them first, the AI makes bold outfits as safe as any other
  strikingPieces: arrayOf({ type: 'integer' }),
  outfits: arrayOf(
    objectSchema({ idea: STRING, items: arrayOf({ type: 'integer' }), reason: STRING, tips: arrayOf(STRING) })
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

  protected async suggestOutfits(brief: OutfitBrief, count: number): Promise<OutfitSet> {
    const { fahrenheit, outfits } = await requestJson<OutfitAnswer>(
      this.feature,
      ANSWER_SCHEMA,
      buildStylistMessages(brief, count)
    );
    const usable = outfits.flatMap(({ items: numbers, reason, tips }) => {
      const items = findItems(numbers, brief.wardrobe);
      return items ? [{ items, reason, tips }] : [];
    });
    return { outfits: usable, fahrenheit: fahrenheit ?? null };
  }
}

/** Returns null if a number is not in the wardrobe, because the outfit was planned around that item. */
function findItems(numbers: number[], wardrobe: WardrobeItem[]): WardrobeItem[] | null {
  const items = [...new Set(numbers)].map(number => wardrobe[number - 1]);
  return items.every(Boolean) ? items : null;
}
