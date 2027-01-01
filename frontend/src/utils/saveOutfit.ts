import type { WardrobeItem } from '../App';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { apiDelete, apiPost } from './api';
import { findOutfitItems } from './findOutfitItems';
import { requireSuccess } from './requireSuccess';

/** Returns the id of the saved outfit. */
export async function saveOutfit(outfit: GeneratedOutfit, items: WardrobeItem[], prompt?: string): Promise<string> {
  const { justification, stylingSuggestions, worn, hairTip } = outfit;
  const response = await apiPost('/api/outfits/save', {
    ...findOutfitItems(outfit.items, items),
    prompt,
    justification,
    stylingSuggestions,
    worn,
    hairTip,
  });
  const saved: { id: string; error?: string } = await response.json();
  if (!response.ok) {
    throw new Error(saved.error || 'Failed to save outfit');
  }
  return saved.id;
}

interface OutfitChange {
  itemIds: string[];
  /** The items of the outfit that the user started from. */
  changedFrom: string[];
  prompt?: string;
}

/** The server keeps what the stylist said about the original, as far as it still holds. */
export async function saveChangedOutfit(change: OutfitChange): Promise<SavedOutfit> {
  const response = await requireSuccess(apiPost('/api/outfits/save', change), 'Failed to save outfit');
  return response.json();
}

export async function deleteOutfit(id: string): Promise<void> {
  const response = await apiDelete(`/api/outfits/saved/${id}`);
  // The user can have deleted it among the saved outfits already
  if (!response.ok && response.status !== 404) {
    throw new Error("We couldn't undo that. Please try again.");
  }
}
