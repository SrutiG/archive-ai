import { z } from 'zod';
import { requestAnswer } from '../aiClient';
import { CATEGORIES } from '../domain/categories';
import { formatQuickEntryTitle } from '../domain/titles';

const MAX_DESCRIPTION_LENGTH = 300;

export interface GeneratedWardrobeDraftItem {
  title: string;
  category: string;
  description: string;
}

const LISTED_ITEMS = z.object({
  items: z.array(z.object({ title: z.string(), category: z.enum(CATEGORIES), description: z.string() })),
});

const INSTRUCTIONS = `You are a wardrobe assistant. The user will share a free-form stream of consciousness describing clothing or accessory items they own. Extract each distinct item:
- "title": human-friendly title in Title Case, ideally 3-8 words. Start with the brand if the user names one.
- "category": the category that fits best. Gym and lounge clothes go by what they are, such as Tops or Bottoms.
- "description": one or two short sentences (max 250 characters) that keep every detail the user gave about the item: brand, color, material, size, shape, fit, style and where they wear it. Add nothing that they did not say.
A suit is separate items: its jacket, its trousers or skirt, and its vest if they name one.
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
