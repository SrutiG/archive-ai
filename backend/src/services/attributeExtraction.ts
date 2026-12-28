import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { requestAnswer, toAIServiceError } from '../aiClient';
import { findColors, findFabrics, findFits, findPatterns, findSheernesses, findSilhouettes } from '../domain/attributeKeywords';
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
import type { WardrobeItem } from '../domain';
import { keepSuitable } from '../domain/materials';
import { resolveSubCategory } from '../wardrobeSubcategories';
import { withoutBlanks } from './itemAttributes';
import { LIKELY_FABRICS_RULE } from './likelyFabrics';

export type ExtractedAttributes = Pick<
  WardrobeItem,
  | 'brand' | 'colors' | 'fabrics' | 'likelyFabrics' | 'silhouettes' | 'pattern' | 'fit' | 'warmth' | 'sheerness'
  | 'formalities' | 'styleTags' | 'seasons' | 'occasions' | 'measurements'
> & {
  /** Set when the AI step failed and only keyword matching was used. */
  aiWarning?: string;
};

const ITEM_ATTRIBUTES = z.object({
  brand: z.string().nullable(),
  colors: z.array(z.enum(COLORS)),
  fabrics: z.array(z.enum(FABRICS)),
  likelyFabrics: z.array(z.enum(GUESSABLE_FABRICS)),
  silhouettes: z.array(z.enum(SILHOUETTES)),
  pattern: z.enum(PATTERNS).nullable(),
  fit: z.enum(FITS).nullable(),
  warmth: z.enum(WARMTHS).nullable(),
  sheerness: z.enum(SHEERNESSES).nullable(),
  size: z.string().nullable(),
  shoeSize: z.string().nullable(),
  formalities: z.array(z.enum(FORMALITIES)),
  styleTags: z.array(z.enum(STYLE_TAGS)),
  seasons: z.array(z.enum(SEASONS)),
  occasions: z.array(z.enum(OCCASIONS)),
});

const INSTRUCTIONS = `You are a wardrobe assistant. Read the attributes of one clothing item from its title and description, and from its photo if there is one.

Facts: brand, colors, fabrics, silhouettes, pattern, fit, size, shoeSize.
- Include only what the words state or the photo shows. Do not guess, not even from what the brand is known for.
- Where the words and the photo disagree, believe the words.
- The photo can show other clothes too. Read only the item that the title names.
- Take fabrics only from the words, never from the photo. For jewelry, "silver" or "gold" alone is a color. It is a fabric only in words such as "sterling silver" or "14k gold".
- Notes can name other clothes to wear the item with, as in "pairs well with leather skirts". Those words say nothing about the item.
- brand is the maker's usual full name, such as "Maison Margiela" for "Margiela". It is null when no maker is named.
- size is a clothing size, such as "M". For a bag it is Mini, Small, Medium or Large. shoeSize is for shoes only.
- Use the most specific option: "olive" is olive, not green, and "cream" is cream, not white.
- silhouettes covers each part that applies: sleeves or straps, neckline, length, rise and leg shape. For shoes it is the heel, and platform if the sole is one. For boots it is also how high they come up: ankle-length, mid-calf, knee-high or over-the-knee. "sleeveless" goes with the kind of strap when that is known.
- flat-heel is under 1 inch, low-heel under 2, mid-heel up to 3, and high-heel over 3. A 6 inch platform is both high-heel and platform.
- "Mock neck" is mock-neck, not turtleneck.
- Use an empty array or null for anything that is neither stated nor shown.

Guess: likelyFabrics. ${LIKELY_FABRICS_RULE} Look at the photo too. Use an empty array when fabrics is not empty.

Judgments: warmth, sheerness, formalities, styleTags, seasons, occasions.
- warmth is how warm this kind of item usually is to wear, in its material: a wool sweater is warm, trousers and jeans are medium, a linen shirt is lightweight. Beanies, earmuffs, and wool or lined scarves and gloves are warm. A silk scarf is lightweight. A "light gray" item is not lightweight. It is null for jewelry, bags, belts and sunglasses.
- sheerness is whether skin shows through. Knits, denim, wool and dark clothes are opaque. Tights, socks, gloves and scarves can be sheer too. It is null for shoes, jewelry, bags and other accessories, and for pieces that could be either, such as linen, lace, silk or white shirts, or tights with no thickness given.
- For the others, choose every option that clearly suits this kind of item in its material and style.
- Use an empty array when there is too little to judge.`;

/** Such as "Pairs well with leather skirts", up to the end of the sentence. */
const PAIRING_ADVICE = /\b(?:pairs?|pairing|goes|wear|layers?|looks (?:good|great|best))\s(?:[^\s.!?]+\s){0,5}?(?:with|over|under)\b[^.!?\n]*/gi;

type DescribedItem = Pick<WardrobeItem, 'title' | 'category' | 'description'> & {
  /** A `data:` address, because the user's photos are private. */
  photoUrl?: string;
};

/**
 * Reads the details that an item's title, description and photo give. The AI's answer wins, and keyword
 * matching fills what the AI left blank.
 */
export async function extractAttributes({
  title,
  category,
  description = '',
  photoUrl,
}: DescribedItem): Promise<ExtractedAttributes> {
  const kind = { category, subCategory: resolveSubCategory(category, undefined, title, description) };
  const named = findNamedAttributes(`${title} ${description.replace(PAIRING_ADVICE, '')}`, kind);
  const content: ChatCompletionContentPart[] = [
    { type: 'text', text: `Item: ${title}\nCategory: ${category}\nDescription: ${description}` },
  ];
  if (photoUrl) {
    content.push({ type: 'image_url', image_url: { url: photoUrl } });
  }

  try {
    const { size, shoeSize, ...attributes } = await requestAnswer('attributeExtraction', ITEM_ATTRIBUTES, [
      { role: 'system', content: INSTRUCTIONS },
      { role: 'user', content },
    ]);
    const measurements = size || shoeSize ? withoutBlanks({ size, shoeSize }) : undefined;
    return { ...named, ...(withoutBlanks({ ...attributes, measurements }) as ExtractedAttributes) };
  } catch (error) {
    return {
      ...named,
      aiWarning: `Details were filled in by keyword matching only. ${toAIServiceError(error).message}`,
    };
  }
}

function findNamedAttributes(text: string, kind: Pick<WardrobeItem, 'category' | 'subCategory'>): ExtractedAttributes {
  return withoutBlanks({
    colors: findColors(text),
    fabrics: keepSuitable(findFabrics(text), kind),
    silhouettes: findSilhouettes(text),
    pattern: findPatterns(text)[0],
    fit: findFits(text)[0],
    sheerness: findSheernesses(text)[0],
  });
}
