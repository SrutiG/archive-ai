import { useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import { describePlan, EMPTY_PLAN, type OutfitPlan } from '../utils/outfitPlan';
import type { GeneratedOutfit, GeneratedSet } from './useGeneratedOutfits';
import { usePlanDefaults } from './usePlanDefaults';

/** What the user asks for, and making outfits from it. The plan stays after a set is made, so it can be changed. */
export function useOutfitRequest(onGenerated: (generated: GeneratedSet) => void) {
  const [answers, setAnswers] = useState<Partial<OutfitPlan>>({});
  // An answer that was cleared is there as undefined, so it takes the place of the default
  const plan: OutfitPlan = { ...EMPTY_PLAN, ...usePlanDefaults(), ...answers };
  const [selectedItems, setSelectedItems] = useState<WardrobeItem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changePlan = (changes: Partial<OutfitPlan>) => setAnswers(current => ({ ...current, ...changes }));

  /**
   * Fills in an earlier plan, unless the user already answered something. The weather at home may have
   * changed since, or could not be loaded then.
   */
  const startFrom = (earlier: OutfitPlan) => {
    const { degrees, homeCity, temperatureUnit, ...otherAnswers } = earlier;
    const answered = homeCity || degrees === undefined ? otherAnswers : { ...otherAnswers, degrees, homeCity, temperatureUnit };
    setAnswers(current => (Object.keys(current).length > 0 ? current : answered));
  };

  /** Goes back to the defaults. Returns a way to bring the answers back. */
  const clear = () => {
    setAnswers({});
    setSelectedItems([]);
    setError(null);
    return () => {
      setAnswers(answers);
      setSelectedItems(selectedItems);
    };
  };

  const makeOutfits = async (requested: OutfitPlan, selectedItemIds: string[]): Promise<boolean> => {
    setIsGenerating(true);
    setError(null);
    try {
      const prompt = describePlan(requested);
      const response = await apiPost('/api/outfits/generate', { prompt, selectedItemIds, comfort: requested.comfort });
      const answer: { outfits: GeneratedOutfit[]; warning?: string; error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(answer.error || 'Failed to generate outfits');
      }
      onGenerated({ outfits: answer.outfits, warning: answer.warning, prompt, plan: requested, selectedItemIds });
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to generate outfits');
      return false;
    } finally {
      setIsGenerating(false);
    }
  };

  const generate = async (): Promise<boolean> => {
    const isMade = await makeOutfits(plan, selectedItems.map(item => item.id));
    if (isMade) {
      // The form stays open meanwhile, so keep pieces that were picked for the next set
      setSelectedItems(current => (current === selectedItems ? [] : current));
    }
    return isMade;
  };

  /** Makes a set like an earlier one, from a changed plan. The form shows the changed plan. */
  const regenerate = async (changedPlan: OutfitPlan, selectedItemIds: string[]) => {
    setAnswers(changedPlan);
    await makeOutfits(changedPlan, selectedItemIds);
  };

  const hasAnswers = Object.keys(answers).length > 0 || selectedItems.length > 0;
  return {
    plan, changePlan, startFrom, selectedItems, setSelectedItems, hasAnswers, clear,
    isGenerating, error, generate, regenerate,
  };
}
