import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import { describePlan, EMPTY_PLAN, type OutfitPlan } from '../utils/outfitPlan';
import type { GeneratedOutfit, GeneratedSet } from './useGeneratedOutfits';

/** What the user asks for, and making outfits from it. The plan stays after a set is made, so it can be changed. */
export function useOutfitRequest(onGenerated: (generated: GeneratedSet) => void) {
  const [plan, setPlan] = useState(EMPTY_PLAN);
  const [selectedItems, setSelectedItems] = useState<WardrobeItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changePlan = (changes: Partial<OutfitPlan>) => setPlan(current => ({ ...current, ...changes }));

  const generate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const prompt = describePlan(plan);
      const response = await apiPost('/api/outfits/generate', {
        prompt,
        selectedItemIds: selectedItems.map(item => item.id),
      });
      const answer: { outfits: GeneratedOutfit[]; error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(answer.error || 'Failed to generate outfits');
      }
      onGenerated({ outfits: answer.outfits, prompt });
      setSelectedItems([]);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to generate outfits');
    } finally {
      setIsGenerating(false);
    }
  };

  return { plan, changePlan, selectedItems, setSelectedItems, isGenerating, error, generate };
}
