import { WardrobeItem } from './domain';
import { CATEGORIES } from './domain/categories';
import type { FeedbackSignalSummary } from './outfitFeedback';
import {
  AIServiceError,
  NULLABLE_STRING,
  STRING,
  arrayOf,
  objectSchema,
  requestJson,
} from './aiClient';

export interface OutfitFeedback {
  id: string;
  itemTitles: string[];
  type: 'like' | 'dislike';
  feedback?: string;
  createdAt: string;
  prompt?: string;
}

export interface ExploreSuggestion {
  title: string;
  category: string;
  description: string;
  brand?: string; // Brand or store name
  pairsWellWith: string[];
}

export async function generateExploreSuggestions(
  wardrobeItems: WardrobeItem[],
  userProfile?: { height?: number; weight?: number; heightUnit?: string; weightUnit?: string; stylePreferences?: string; brands?: string[]; hairColor?: string; hairTexture?: string; skinColor?: string },
  feedback?: OutfitFeedback[],
  feedbackSummary?: FeedbackSignalSummary | null
): Promise<ExploreSuggestion[]> {
  try {
    console.log('[LLM] Starting explore suggestions generation...');
    
    // Group items by category
    const itemsByCategory = wardrobeItems.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = [];
      }
      acc[item.category].push(item);
      return acc;
    }, {} as Record<string, WardrobeItem[]>);

    // Build wardrobe summary
    const categorySummary = Object.entries(itemsByCategory)
      .map(([category, items]) => `${category}: ${items.length} items (${items.map(i => i.title).join(', ')})`)
      .join('\n');

    const allItemTitles = wardrobeItems.map(item => item.title).join(', ');
    
    // Build user profile context
    let userContext = '';
    if (userProfile) {
      const contextParts: string[] = [];
      
      if (userProfile.height && userProfile.weight) {
        contextParts.push(`Height ${userProfile.height} ${userProfile.heightUnit || 'inches'}, Weight ${userProfile.weight} ${userProfile.weightUnit || 'lbs'}`);
      }
      
      if (userProfile.stylePreferences) {
        contextParts.push(`Style preferences: ${userProfile.stylePreferences}`);
      }
      
      if (userProfile.brands && userProfile.brands.length > 0) {
        contextParts.push(`Favorite brands: ${userProfile.brands.join(', ')}`);
      }
      
      // Appearance details
      const appearanceParts: string[] = [];
      if (userProfile.hairColor) {
        appearanceParts.push(`hair color: ${userProfile.hairColor}`);
      }
      if (userProfile.hairTexture) {
        appearanceParts.push(`hair texture: ${userProfile.hairTexture}`);
      }
      if (userProfile.skinColor) {
        appearanceParts.push(`skin color: ${userProfile.skinColor}`);
      }
      if (appearanceParts.length > 0) {
        contextParts.push(`Appearance: ${appearanceParts.join(', ')}`);
      }
      
      if (contextParts.length > 0) {
        userContext = `User profile: ${contextParts.join('. ')}. `;
      }
    }

    // Add feedback context if provided
    let feedbackContext = '';
    if (feedback && feedback.length > 0) {
      const likes = feedback.filter(f => f.type === 'like');
      const dislikes = feedback.filter(f => f.type === 'dislike');
      
      const feedbackParts: string[] = [];
      
      if (likes.length > 0) {
        const likedItems = likes.map(f => f.itemTitles.join(', ')).join('; ');
        feedbackParts.push(`User liked outfits with: ${likedItems}`);
      }
      
      if (dislikes.length > 0) {
        const dislikedItems = dislikes.map(f => f.itemTitles.join(', ')).join('; ');
        feedbackParts.push(`User disliked outfits with: ${dislikedItems}`);
      }
      
      if (feedbackParts.length > 0) {
        feedbackContext = `User feedback: ${feedbackParts.join('. ')}. `;
      }
    }

    const summaryContext = formatFeedbackSummaryContext(feedbackSummary);
    if (summaryContext) {
      feedbackContext += ` ${summaryContext}`;
    }

    console.log('[LLM] Calling OpenAI API for explore suggestions...');
    const parsed = await requestJson<{ suggestions: Array<ExploreSuggestion & { brand: string | null }> }>(
      'exploreSuggestions',
      objectSchema({
        suggestions: arrayOf(
          objectSchema({
            title: STRING,
            category: { type: 'string', enum: CATEGORIES },
            description: STRING,
            brand: NULLABLE_STRING,
            pairsWellWith: arrayOf(STRING),
          })
        ),
      }),
      [
        {
          role: 'system',
          content: `You are a fashion stylist and wardrobe consultant. Analyze the user's wardrobe and identify gaps or missing pieces that would enhance their style. Suggest specific items that would complement their existing wardrobe and match their style preferences. When suggesting brands, consider the user's favorite brands and suggest items similar in style/aesthetic to those brands, but don't limit yourself to only those brands. Return suggestions as a JSON object with a key "suggestions" containing an array of objects, each with: "title" (specific item name, e.g., "Black Leather Ankle Boots", "Oversized White Button-Down Shirt"), "category" (from: ${CATEGORIES.join(', ')}), "description" (detailed description of the item including color, style, fit, etc.), "brand" (brand or store name where this item could be found - can be the exact brand if appropriate, or "similar to X brand" to indicate items with similar aesthetic to user's favorite brands, e.g., "Rick Owens", "similar to Rick Owens", "Zara", "Everlane", "Vintage"), and "pairsWellWith" (array of 2-4 existing wardrobe item titles it would pair well with). Do NOT include "link" or "imageUrl" fields - these will be generated automatically. Generate up to 9 suggestions.`
        },
        {
          role: 'user',
          content: `${userContext}${feedbackContext}Analyze this wardrobe and suggest items that would fill gaps or enhance the collection:\n\nCurrent wardrobe:\n${categorySummary}\n\nAll items: ${allItemTitles}\n\nBased on the user's style preferences, favorite brands, and existing wardrobe, suggest up to 9 specific items that would complement their collection. When suggesting brands, consider the user's favorite brands and suggest items with similar aesthetic/style to those brands (you can say "similar to [brand name]" if suggesting a different brand with similar aesthetic, or use the exact brand name if appropriate). For each suggestion, provide: a specific item name (e.g., "Black Leather Ankle Boots" not just "boots"), a detailed description including color, style, and fit, a brand/store name where this item could be found (be specific with designer names or stores that match the user's style, or use "similar to [brand]" format), and list 2-4 existing wardrobe items it would pair well with. Do NOT include links or image URLs - these will be generated automatically. Return a JSON object with a "suggestions" key containing an array of suggestion objects.`
        }
      ]
    );

    const suggestions = parsed.suggestions
      .slice(0, 9)
      .map(({ brand, ...suggestion }) => ({
        ...suggestion,
        ...(brand ? { brand } : {}),
        pairsWellWith: suggestion.pairsWellWith.filter(title => allItemTitles.includes(title)).slice(0, 4)
      }))
      .filter(suggestion => suggestion.pairsWellWith.length > 0);

    if (suggestions.length === 0 && wardrobeItems.length > 0) {
      throw new AIServiceError('bad_response', 'The AI did not return any usable suggestions. Please try again.');
    }

    console.log(`[LLM] Generated ${suggestions.length} explore suggestions`);
    return suggestions;
  } catch (error) {
    console.error('[LLM] Error generating explore suggestions:', error);
    if (error instanceof Error) {
      console.error('[LLM] Error details:', error.message);
      console.error('[LLM] Stack:', error.stack);
    }
    throw error;
  }
}

function formatFeedbackSummaryContext(summary?: FeedbackSignalSummary | null): string {
  if (!summary) {
    return '';
  }

  const sections: string[] = [];

  const negative = (summary.negativeHighlights || [])
    .slice(0, 3)
    .map(stripHighlightPrefix)
    .filter(Boolean);
  if (negative.length > 0) {
    sections.push(`Recurring dislikes: ${negative.join('; ')}`);
  }

  const positive = (summary.positiveHighlights || [])
    .slice(0, 2)
    .map(stripHighlightPrefix)
    .filter(Boolean);
  if (positive.length > 0) {
    sections.push(`Reliable wins: ${positive.join('; ')}`);
  }

  const scenario = (summary.scenarioHighlights || [])
    .slice(0, 2)
    .map(stripHighlightPrefix)
    .filter(Boolean);
  if (scenario.length > 0) {
    sections.push(`Scenario reminders: ${scenario.join('; ')}`);
  }

  const patternNotes: string[] = [];
  if (summary.stylePatterns?.negative?.length) {
    patternNotes.push(`Trouble spots: ${summary.stylePatterns.negative.slice(0, 1).join('; ')}`);
  }
  if (summary.stylePatterns?.mixed?.length) {
    patternNotes.push(`Mixed reactions: ${summary.stylePatterns.mixed.slice(0, 1).join('; ')}`);
  }
  if (summary.stylePatterns?.positive?.length) {
    patternNotes.push(`Hero combos: ${summary.stylePatterns.positive.slice(0, 1).join('; ')}`);
  }
  if (patternNotes.length > 0) {
    sections.push(patternNotes.join(' '));
  }

  if (sections.length === 0) {
    return '';
  }

  return `Feedback summary: ${sections.join(' | ')}.`;
}

function stripHighlightPrefix(highlight: string): string {
  return highlight.replace(/^(likes|dislikes)\s*×?\d*[:\s-]*/i, '').trim();
}
