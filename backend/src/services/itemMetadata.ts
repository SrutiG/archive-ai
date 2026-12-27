import type { ChatCompletionContentPart } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { AIServiceError, requestAnswer, toAIServiceError } from '../aiClient';
import type { WardrobeItem } from '../domain';
import {
  COLORS,
  FABRICS,
  FITS,
  FORMALITIES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  SILHOUETTES,
  STYLE_TAGS,
} from '../domain/attributeOptions';

export function detectCategoryFromKeywords(title: string, description?: string): string | null {
  const text = `${title} ${description || ''}`.toLowerCase();
  
  // Strong indicators for each category
  const categoryKeywords: Record<string, RegExp[]> = {
    'Bottoms': [
      /\b(pant|pants|trouser|trousers|jean|jeans|short|shorts|skirt|skirts|legging|leggings|jogger|joggers|sweatpant|sweatpants|culotte|culottes)\b/i
    ],
    'Shoes': [
      /\b(shoe|shoes|boot|boots|sneaker|sneakers|heel|heels|pump|pumps|loafer|loafers|flat|flats|sandal|sandals|mule|mules|clog|clogs|oxford|trainer|trainers|wedge|wedges|slipper|slippers|hoka|transport)\b/i
    ],
    'Tops': [
      /\b(top|tops|shirt|shirts|blouse|blouses|tee|tees|t-shirt|t-shirts|tank|tanks|camisole|camisoles|sweater|sweaters|cardigan|cardigans|hoodie|hoodies|pullover|sweatshirt|sweatshirts|bodysuit|bodysuits)\b/i
    ],
    'Outerwear': [
      /\b(jacket|jackets|coat|coats|blazer|blazers|vest|vests|parka|parkas|bomber|trench|windbreaker|windbreakers)\b/i
    ],
    'Dresses & One-Pieces': [
      /\b(dress|dresses|gown|gowns|jumpsuit|jumpsuits|romper|rompers|overall|overalls)\b/i
    ],
    'Accessories': [
      /\b(ring|rings|necklace|necklaces|bracelet|bracelets|earring|earrings|pendant|pendants|chain|chains|jewelry|jewellery|bag|bags|handbag|handbags|purse|purses|clutch|backpack|backpacks|belt|belts|hat|hats|beanie|beanies|scarf|scarves|watch|watches|sunglasses|glove|gloves|brooch|brooches|pin|pins|headband|headbands|shawl|shawls)\b/i
    ],
    'Swimwear': [
      /\b(swimsuit|swimsuits|bikini|bikinis|swimwear|bathing suit|bathing suits)\b/i
    ],
    'Underwear & Sleepwear': [
      /\b(underwear|bra|bras|panties|panty|lingerie|sleepwear|pajama|pajamas|nightgown|nightgowns|robe|robes)\b/i
    ],
    'Activewear': [
      /\b(activewear|athletic|sportswear|gym wear|workout|yoga pants|yoga top)\b/i
    ],
  };
  
  // Check each category, return first match
  for (const [category, patterns] of Object.entries(categoryKeywords)) {
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        return category;
      }
    }
  }
  
  return null;
}

const ITEM_METADATA = z.object({
  category: z.string().nullable(),
  subCategory: z.string().nullable(),
  colors: z.array(z.enum(COLORS)),
  fabrics: z.array(z.enum(FABRICS)),
  pattern: z.enum(PATTERNS).nullable(),
  silhouettes: z.array(z.enum(SILHOUETTES)),
  fit: z.enum(FITS).nullable(),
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
    | 'category' | 'colors' | 'fabrics' | 'pattern' | 'silhouettes' | 'fit'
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
  // First, try keyword-based detection as a strong signal
  const keywordCategory = detectCategoryFromKeywords(title, description);
  if (keywordCategory) {
    console.log(`[ProductSearch] Keyword-based category detection: "${keywordCategory}" for "${title}"`);
  }
  
  try {
    const prompt = `Analyze this fashion item and extract structured metadata. Return ONLY valid JSON.

Item: ${title}
${description ? `Description: ${description}` : ''}
${imageUrl ? `Image available: Yes - analyze the image for visual details like neckline, crop, sleeve length, etc.` : ''}

CRITICAL CATEGORIZATION RULES (follow these in order):
1. SHOES: If the title/description contains ANY of these words, it MUST be "Shoes": shoe, shoes, boot, boots, sneaker, sneakers, heel, heels, pump, pumps, loafer, loafers, flat, flats, sandal, sandals, mule, mules, clog, clogs, oxford, trainer, trainers, wedge, wedges, slipper, slippers, hoka, transport, running shoe, walking shoe
2. BOTTOMS: If the title/description contains ANY of these words, it MUST be "Bottoms": pant, pants, trouser, trousers, jean, jeans, short, shorts, skirt, skirts, legging, leggings, jogger, joggers, sweatpant, sweatpants, culotte, culottes, painter pant, pull-on pant, wide leg, straight leg
3. ACCESSORIES: Only if the title/description contains: ring, necklace, bracelet, earring, pendant, chain, jewelry, accessory, bag, belt, hat, scarf, watch, sunglasses, glove, brooch, pin, headband, shawl
4. TOPS: Only if it's clearly a shirt, blouse, sweater, t-shirt, tank, camisole, hoodie, etc. - NOT pants, skirts, or shoes
5. OUTERWEAR: Only if it's clearly a jacket, coat, blazer, vest, parka, bomber, trench, windbreaker
6. DRESSES: Only if it's clearly a dress, gown, jumpsuit, romper, overall

${keywordCategory ? `STRONG HINT: Based on keywords, this item is likely "${keywordCategory}". Verify this is correct, but if the title/description clearly matches "${keywordCategory}" keywords, use that category.` : ''}

Extract and return a JSON object with these fields (use null or an empty array for anything you cannot confidently determine):
- category: One of: Tops, Bottoms, Dresses & One-Pieces, Outerwear, Shoes, Accessories, Underwear & Sleepwear, Swimwear, Activewear
  * CRITICAL: If the title contains "pant", "pants", "jean", "jeans", "short", "shorts", "skirt", "skirt", "legging", "leggings", "jogger", "joggers", it MUST be "Bottoms"
  * CRITICAL: If the title contains "shoe", "shoes", "boot", "boots", "sneaker", "sneakers", "heel", "heels", "pump", "pumps", "loafer", "loafers", "flat", "flats", "sandal", "sandals", "mule", "mules", "clog", "clogs", "oxford", "trainer", "trainers", "wedge", "wedges", "hoka", "transport", it MUST be "Shoes"
  * "Bottoms" includes: pants, jeans, trousers, shorts, skirts (mini, midi, maxi), leggings, joggers, sweatpants, culottes, painter pants, pull-on pants, wide leg pants, straight leg pants, etc.
  * "Shoes" includes: all footwear - boots, sneakers, heels, pumps, loafers, flats, sandals, mules, clogs, oxfords, trainers, wedges, slippers, running shoes, walking shoes, etc.
  * "Accessories" includes: jewelry (rings, necklaces, bracelets, earrings, pendants), bags, belts, hats, scarves, watches, sunglasses, gloves, etc.
  * "Tops" includes: shirts, t-shirts, blouses, sweaters, hoodies, tanks, camisoles, etc. - NOT skirts, pants, or shoes
- subCategory: Specific subcategory (e.g., "T-Shirts", "Jeans", "Skirts", "Midi Skirts", "Ankle Boots", "Rings", "Necklaces", "Bracelets", "Earrings", "Bags", "Belts")
- colors: The most specific options that fit, such as olive rather than green
- fabrics: What it is made of
- pattern: "solid" if it has no pattern
- silhouettes: Neckline, sleeve length, length, rise, leg and shape, whichever apply to this kind of item
- fit: How closely it is cut to the body
- formalities, styleTags, seasons, occasions: Every option that clearly suits it
- measurements: Object with size info if available (e.g., {"size": "M", "waist": 32})

IMPORTANT: If an image is available, analyze it carefully for visual details like:
- Neckline type and style
- Whether it's cropped or full length
- Sleeve length and style
- Overall fit and silhouette
- Any distinctive design elements

Return ONLY the JSON object, no other text.`;

    const content: ChatCompletionContentPart[] = [{ type: 'text', text: prompt }];
    if (imageUrl) {
      content.push({ type: 'image_url', image_url: { url: imageUrl } });
    }

    const parsed = await requestAnswer('productMetadata', ITEM_METADATA, [
      { role: 'system', content: 'You are a fashion metadata extraction assistant.' },
      { role: 'user', content },
    ]);

    // Keyword-based detection is more reliable than the model when it finds a match
    if (keywordCategory && parsed.category !== keywordCategory) {
      console.warn(`[ProductSearch] LLM returned category "${parsed.category}" but keyword detection suggests "${keywordCategory}". Using keyword-based category.`);
    }
    const measurements = Object.fromEntries(
      Object.entries(parsed.measurements).filter((entry): entry is [string, string | number] => entry[1] !== null)
    );
    return {
      category: keywordCategory || parsed.category || undefined,
      subCategory: parsed.subCategory || undefined,
      colors: nonEmpty(parsed.colors),
      fabrics: nonEmpty(parsed.fabrics),
      pattern: parsed.pattern || undefined,
      silhouettes: nonEmpty(parsed.silhouettes),
      fit: parsed.fit || undefined,
      formalities: nonEmpty(parsed.formalities),
      styleTags: nonEmpty(parsed.styleTags),
      seasons: nonEmpty(parsed.seasons),
      occasions: nonEmpty(parsed.occasions),
      measurements: Object.keys(measurements).length > 0 ? measurements : undefined,
    };
  } catch (error) {
    // A 400 usually means OpenAI could not download the shop's photo, so try again with the text alone
    if (imageUrl && error instanceof AIServiceError && (error.cause as { status?: number } | undefined)?.status === 400) {
      return extractItemMetadata(title, description);
    }
    return {
      ...(keywordCategory ? { category: keywordCategory } : {}),
      aiWarning: `Details were filled in by keyword matching only. ${toAIServiceError(error).message}`,
    };
  }
}
