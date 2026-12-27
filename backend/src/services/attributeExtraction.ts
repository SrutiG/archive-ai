import { z } from 'zod';
import { requestAnswer, toAIServiceError } from '../aiClient';
import { findColors, findFabrics, findFits, findPatterns, findSilhouettes } from '../domain/attributeKeywords';
import { COLORS, FABRICS, FITS, PATTERNS, SILHOUETTES } from '../domain/attributeOptions';
import type { WardrobeItem } from '../domain';
import { withoutBlanks } from './itemAttributes';

const MIN_DESCRIPTION_LENGTH_FOR_AI = 20;

export type ExtractedAttributes = Pick<WardrobeItem, 'colors' | 'fabrics' | 'silhouettes' | 'pattern' | 'fit'> & {
  /** Set when the AI step failed and only keyword matching was used. */
  aiWarning?: string;
};

const STATED_ATTRIBUTES = z.object({
  colors: z.array(z.enum(COLORS)),
  fabrics: z.array(z.enum(FABRICS)),
  silhouettes: z.array(z.enum(SILHOUETTES)),
  pattern: z.enum(PATTERNS).nullable(),
  fit: z.enum(FITS).nullable(),
});

const INSTRUCTIONS = `You are a wardrobe assistant. Read the attributes of one clothing item from its description.
- Include only what the title or description states. Do not guess.
- Use the most specific option: "olive" is olive, not green, and "cream" is cream, not white.
- "Mock neck" is mock-neck, not turtleneck.
- Use an empty array or null for anything that is not mentioned.`;

/**
 * Reads the details that a description states. The AI's answer wins, and keyword matching fills
 * what the AI left blank.
 */
export async function extractAttributesFromDescription(
  description: string,
  title: string,
  category: string
): Promise<ExtractedAttributes> {
  if (!description.trim()) {
    return {};
  }

  const named = findNamedAttributes(`${title} ${description}`);
  if (description.length <= MIN_DESCRIPTION_LENGTH_FOR_AI) {
    return named;
  }

  try {
    const stated = await requestAnswer('attributeExtraction', STATED_ATTRIBUTES, [
      { role: 'system', content: INSTRUCTIONS },
      { role: 'user', content: `Item: ${title}\nCategory: ${category}\nDescription: ${description}` },
    ]);
    return { ...named, ...(withoutBlanks(stated) as ExtractedAttributes) };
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
  });
}
