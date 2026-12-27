import { z } from 'zod';
import { requestAnswer } from '../aiClient';
import { CATEGORIES } from '../domain/categories';
import { formatQuickEntryTitle } from '../domain/titles';

const MAX_DESCRIPTION_LENGTH = 200;

export interface GeneratedWardrobeDraftItem {
  title: string;
  category: string;
  description: string;
}

const LISTED_ITEMS = z.object({
  items: z.array(z.object({ title: z.string(), category: z.enum(CATEGORIES), description: z.string() })),
});

const INSTRUCTIONS = `You are a wardrobe assistant. The user will share a free-form stream of consciousness describing clothing or accessory items they own. Extract each distinct item:
- "title": human-friendly title in Title Case, ideally 3-8 words.
- "category": the category that fits best.
- "description": short sentence (max 160 characters) summarizing the item's color, fabric, fit, or style.
If no items are found, return an empty list.`;

/** Finds the separate items in a free-text list of clothes. Throws AIServiceError if the AI fails. */
export async function generateWardrobeItemsFromText(input: string): Promise<GeneratedWardrobeDraftItem[]> {
  const text = input.trim();
  if (!text) {
    return [];
  }

  const { items } = await requestAnswer('quickEntry', LISTED_ITEMS, [
    { role: 'system', content: INSTRUCTIONS },
    { role: 'user', content: text },
  ]);

  const draftByTitle = new Map<string, GeneratedWardrobeDraftItem>();
  for (const { title: rawTitle, category, description } of items) {
    const title = formatQuickEntryTitle(rawTitle);
    if (title && !draftByTitle.has(title)) {
      draftByTitle.set(title, { title, category, description: shorten(description.trim() || title) });
    }
  }
  return [...draftByTitle.values()];
}

function shorten(description: string): string {
  return description.length > MAX_DESCRIPTION_LENGTH
    ? `${description.slice(0, MAX_DESCRIPTION_LENGTH - 3)}...`
    : description;
}
