export interface ExploreSuggestion {
  id: string;
  title: string;
  category: string;
  description: string;
  brand?: string; // Brand or store name
  link?: string; // URL to find/buy the item
  pairsWellWith: string[]; // Array of existing wardrobe item titles
  imageUrl?: string; // URL to product image (from LLM or generated)
  createdAt: string;
}
