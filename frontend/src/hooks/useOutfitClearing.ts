import { useState } from 'react';
import type { useGeneratedOutfits } from './useGeneratedOutfits';
import type { useOutfitRequest } from './useOutfitRequest';

interface ClearedPlan {
  hadOutfits: boolean;
  restore: () => void;
}

/** Empties the form and removes the outfits in one go. Both can come back until the next set, because a set uses one of the day's tries. */
export function useOutfitClearing(
  request: ReturnType<typeof useOutfitRequest>,
  { outfits, warning, prompt, plan, selectedItemIds, setGenerated }: ReturnType<typeof useGeneratedOutfits>
) {
  const [cleared, setCleared] = useState<ClearedPlan | null>(null);
  const hasOutfits = outfits.length > 0;

  const clear = () => {
    const restoreRequest = request.clear();
    if (hasOutfits) setGenerated({ outfits: [] });
    setCleared({
      hadOutfits: hasOutfits,
      restore: () => {
        restoreRequest();
        if (hasOutfits) setGenerated({ outfits, warning, prompt, plan, selectedItemIds });
        setCleared(null);
      },
    });
  };

  return {
    canClear: (request.hasAnswers || hasOutfits) && !request.isGenerating,
    cleared,
    clear,
    forgetCleared: () => setCleared(null),
  };
}
