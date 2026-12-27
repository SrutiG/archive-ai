import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { requestAnswer, toAIServiceError } from '../aiClient';
import { findColors, findFabrics, findFits, findPatterns, findSheernesses, findSilhouettes } from '../domain/attributeKeywords';
import {
  COLORS,
  FABRICS,
  FITS,
  FORMALITIES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SHEERNESSES,
  SILHOUETTES,
  STYLE_TAGS,
  WARMTHS,
} from '../domain/attributeOptions';
import type { WardrobeItem } from '../domain';
import { withoutBlanks } from './itemAttributes';

export type ExtractedAttributes = Pick<
  WardrobeItem,
  | 'brand' | 'colors' | 'fabrics' | 'silhouettes' | 'pattern' | 'fit' | 'warmth' | 'sheerness'
  | 'formalities' | 'styleTags' | 'seasons' | 'occasions' | 'measurements'
> & {
  /** Set when the AI step failed and only keyword matching was used. */
  aiWarning?: string;
};

const ITEM_ATTRIBUTES = z.object({
  brand: z.string().nullable(),
  colors: z.array(z.enum(COLORS)),
  fabrics: z.array(z.enum(FABRICS)),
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

Facts: brand, colors, fabrics, silhouettes, pattern, fit, warmth, sheerness, size, shoeSize.
- Include only what the words state or the photo shows. Do not guess, not even from what the brand is known for.
- Where the words and the photo disagree, believe the words.
- The photo can show other clothes too. Read only the item that the title names.
- Take fabrics from the photo only when they are plain to see, such as denim or a cable knit.
- brand is the maker's usual full name, such as "Maison Margiela" for "Margiela". It is null when no maker is named.
- size is a clothing size, such as "M". For a bag it is Mini, Small, Medium or Large. shoeSize is for shoes only.
- Use the most specific option: "olive" is olive, not green, and "cream" is cream, not white.
- warmth is how warm it is to wear, such as a "heavy winter coat". A "light gray" item is not lightweight.
- "Mock neck" is mock-neck, not turtleneck.
- Use an empty array or null for anything that is neither stated nor shown.

Judgments: formalities, styleTags, seasons, occasions.
- Choose every option that clearly suits this kind of item in its material and style.
- Use an empty array when there is too little to judge.`;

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
  const named = findNamedAttributes(`${title} ${description}`);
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

function findNamedAttributes(text: string): ExtractedAttributes {
  return withoutBlanks({
    colors: findColors(text),
    fabrics: findFabrics(text),
    silhouettes: findSilhouettes(text),
    pattern: findPatterns(text)[0],
    fit: findFits(text)[0],
    sheerness: findSheernesses(text)[0],
  });
}
