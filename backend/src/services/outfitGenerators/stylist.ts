import { arrayOf, objectSchema, requestJson, STRING } from '../../aiClient';
import { AI_FEATURES } from '../../aiConfig';
import type { WardrobeItem } from '../../domain';
import { type OutfitBrief, OutfitGenerator, type OutfitSet } from './outfitGenerator';
import { buildStylistMessages } from './stylistPrompt';
import { explainWorn } from './waysToWear';

interface OutfitAnswer {
  fahrenheit: number | null;
  outfits: Array<{ worn?: Array<{ item: number; how: string }>; items: number[]; reason: string; tips: string[] }>;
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
      items: arrayOf({ type: 'integer' }),
      reason: STRING,
      tips: arrayOf(STRING),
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
    const usable = outfits.flatMap(({ worn = [], items: numbers, reason, tips }) => {
      const items = findItems([...numbers, ...worn.map(({ item }) => item)], brief.wardrobe);
      if (!items) return [];
      const pieces = worn.map(({ item, how }) => ({ item: brief.wardrobe[item - 1], how }));
      return [{
        items,
        worn: pieces.map(({ item, how }) => ({ itemId: item.id, how })),
        reason,
        // First, because without them the person would not know that a piece is worn in another way
        tips: [...explainWorn(pieces), ...tips],
      }];
    });
    return { outfits: usable, fahrenheit: fahrenheit ?? null };
  }
}

/** Returns null if a number is not in the wardrobe, because the outfit was planned around that item. */
function findItems(numbers: number[], wardrobe: WardrobeItem[]): WardrobeItem[] | null {
  const items = [...new Set(numbers)].map(number => wardrobe[number - 1]);
  return items.every(Boolean) ? items : null;
}
