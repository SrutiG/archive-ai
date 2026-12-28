import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { couldNotReadPhoto, requestAnswer, toAIServiceError } from '../aiClient';
import type { WardrobeItem } from '../domain';
import { CATEGORIES } from '../domain/categories';
import { findCategoryInText, findCategoryInTitle } from '../domain/categoryKeywords';
import {
  COLORS,
  FABRICS,
  FITS,
  FORMALITIES,
  GUESSABLE_FABRICS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SHEERNESSES,
  SILHOUETTES,
  STYLE_TAGS,
  WARMTHS,
} from '../domain/attributeOptions';
import { LIKELY_FABRICS_RULE } from './likelyFabrics';
import { copyPhotoForAI } from './photoLoading';

const ITEM_METADATA = z.object({
  category: z.enum(CATEGORIES).nullable(),
  subCategory: z.string().nullable(),
  colors: z.array(z.enum(COLORS)),
  fabrics: z.array(z.enum(FABRICS)),
  likelyFabrics: z.array(z.enum(GUESSABLE_FABRICS)),
  pattern: z.enum(PATTERNS).nullable(),
  silhouettes: z.array(z.enum(SILHOUETTES)),
  fit: z.enum(FITS).nullable(),
  warmth: z.enum(WARMTHS).nullable(),
  sheerness: z.enum(SHEERNESSES).nullable(),
  formalities: z.array(z.enum(FORMALITIES)),
  styleTags: z.array(z.enum(STYLE_TAGS)),
  seasons: z.array(z.enum(SEASONS)),
  occasions: z.array(z.enum(OCCASIONS)),
  measurements: z.object({
    size: z.string().nullable(),
    shoeSize: z.string().nullable(),
    waist: z.number().nullable(),
    inseam: z.number().nullable(),
    chest: z.number().nullable(),
    length: z.number().nullable(),
  }),
});

const nonEmpty = <T>(values: T[]): T[] | undefined => (values.length > 0 ? values : undefined);

type ItemMetadata = Partial<
  Pick<
    WardrobeItem,
    | 'category' | 'colors' | 'fabrics' | 'likelyFabrics' | 'pattern' | 'silhouettes' | 'fit' | 'warmth' | 'sheerness'
    | 'formalities' | 'styleTags' | 'seasons' | 'occasions' | 'measurements'
  >
> & {
  subCategory?: string;
  /** Set when the AI step failed and only keyword matching was used. */
  aiWarning?: string;
};

export async function extractItemMetadata(
  title: string,
  description?: string,
  imageUrl?: string
): Promise<ItemMetadata> {
  const namedCategory = findCategoryInTitle(title) ?? findCategoryInText(description);

  try {
    const prompt = `Read the details of this fashion item. Use null or an empty array for anything you cannot tell with confidence.

Item: ${title}
${description ? `Description: ${description}` : ''}
${imageUrl ? 'The photo is attached. Use it for details such as neckline, sleeves, length and fit.' : ''}

- category: What the item is, judged from the title, the description and the photo together. Names can mislead: a "Day Glove" with a rubber sole is a shoe. Skirts, shorts, trousers and overalls are Bottoms, never Tops. One piece that covers the body and the legs, such as a jumpsuit, catsuit, full bodysuit, onesie or coveralls, is Dresses with the subCategory "Jumpsuits & Rompers", unless it is sold as pajamas.
- subCategory: Specific subcategory (e.g., "T-Shirts", "Jeans", "Skirts", "Ankle Boots", "Rings", "Belts"). For hats, "Baseball Cap", "Bucket Hat", "Sun Hat", "Beret" or "Flat Cap", and "Hat" only for other kinds
- colors: The most specific options that fit, such as olive rather than green
- fabrics: What the title or description says it is made of. For jewelry, "silver" or "gold" alone is a color, not a fabric
- likelyFabrics: Only when fabrics is empty. ${LIKELY_FABRICS_RULE}
- pattern: "solid" if it has no pattern
- silhouettes: Neckline, sleeve length, length, rise, leg and shape, whichever apply to this kind of item. For shoes, the heel (flat under 1 inch, low under 2, mid up to 3, high over 3) and platform. For boots, also ankle-length, mid-calf, knee-high or over-the-knee
- fit: How closely it is cut to the body
- warmth: How warm it is to wear. Null for jewelry, bags and belts
- sheerness: Whether skin shows through the fabric. Null for shoes, jewelry, bags and belts
- formalities, styleTags, seasons, occasions: Every option that clearly suits it
- measurements: Object with size info if available (e.g., {"size": "M", "waist": 32})`;

    const content: ChatCompletionContentPart[] = [{ type: 'text', text: prompt }];
    if (imageUrl) {
      content.push({ type: 'image_url', image_url: { url: imageUrl } });
    }

    const parsed = await requestAnswer('productMetadata', ITEM_METADATA, [
      { role: 'system', content: 'You are a fashion metadata extraction assistant.' },
      { role: 'user', content },
    ]);

    const measurements = Object.fromEntries(
      Object.entries(parsed.measurements).filter((entry): entry is [string, string | number] => entry[1] !== null)
    );
    return {
      category: parsed.category || namedCategory,
      subCategory: parsed.subCategory || undefined,
      colors: nonEmpty(parsed.colors),
      fabrics: nonEmpty(parsed.fabrics),
      likelyFabrics: nonEmpty(parsed.likelyFabrics),
      pattern: parsed.pattern || undefined,
      silhouettes: nonEmpty(parsed.silhouettes),
      fit: parsed.fit || undefined,
      warmth: parsed.warmth || undefined,
      sheerness: parsed.sheerness || undefined,
      formalities: nonEmpty(parsed.formalities),
      styleTags: nonEmpty(parsed.styleTags),
      seasons: nonEmpty(parsed.seasons),
      occasions: nonEmpty(parsed.occasions),
      measurements: Object.keys(measurements).length > 0 ? measurements : undefined,
    };
  } catch (error) {
    if (imageUrl && couldNotReadPhoto(error)) {
      // Shops that refuse the AI service, or answer it too slowly, often answer us
      const ownCopy = imageUrl.startsWith('data:') ? undefined : await copyPhotoForAI(imageUrl);
      return extractItemMetadata(title, description, ownCopy);
    }
    return {
      category: namedCategory,
      aiWarning: `Details were filled in by keyword matching only. ${toAIServiceError(error).message}`,
    };
  }
}
