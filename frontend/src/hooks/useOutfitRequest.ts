import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import type { GeneratedOutfit, GeneratedSet } from './useGeneratedOutfits';

/** What the user asks for, and making outfits from it. The words stay after a set is made, so they can be changed. */
export function useOutfitRequest(onGenerated: (generated: GeneratedSet) => void) {
  const [prompt, setPrompt] = useState('');
  const [selectedItems, setSelectedItems] = useState<WardrobeItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const requestedPrompt = prompt.trim() || undefined;
      const response = await apiPost('/api/outfits/generate', {
        prompt: requestedPrompt,
        selectedItemIds: selectedItems.map(item => item.id),
      });
      const answer: { outfits: GeneratedOutfit[]; error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(answer.error || 'Failed to generate outfits');
      }
      onGenerated({ outfits: answer.outfits, prompt: requestedPrompt });
      setSelectedItems([]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to generate outfits');
    } finally {
      setIsGenerating(false);
    }
  };

  return { prompt, setPrompt, selectedItems, setSelectedItems, isGenerating, error, generate };
}
