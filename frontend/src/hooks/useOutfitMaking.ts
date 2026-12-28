import { useState } from 'react';
import type { OutfitPlan } from '../utils/outfitPlan';
import { useFormFold } from './useFormFold';
import { useGeneratedOutfits } from './useGeneratedOutfits';
import { useOutfitRequest } from './useOutfitRequest';
import { useOutfitTries } from './useOutfitTries';

/** The plan, the outfits made from it, and whether the form or the outfits have the page. */
export function useOutfitMaking(userId: string) {
  const { tries, loading: triesLoading, reload: reloadTries } = useOutfitTries();
  const generated = useGeneratedOutfits(userId);
  /** Goes up with each new set. */
  const [setsMade, setSetsMade] = useState(0);
  const [isPlanReopened, setIsPlanReopened] = useState(false);
  const fold = useFormFold();
  const request = useOutfitRequest(outfits => {
    generated.setGenerated(outfits);
    setSetsMade(count => count + 1);
    // With the new set, so that the page scrolls to where it ends up
    fold.finishMaking(true);
  });

  const generate = async () => {
    fold.startMaking();
    const isMade = await request.generate();
    if (!isMade) fold.finishMaking(false);
    reloadTries();
  };

  /** Makes a set for the same clothes from a changed plan. */
  const adjust = async (plan: OutfitPlan) => {
    await request.regenerate(plan, generated.selectedItemIds ?? []);
    reloadTries();
  };

  const reopenPlan = () => {
    if (generated.plan) request.startFrom(generated.plan);
    setIsPlanReopened(true);
    fold.open();
  };

  const isFormFolded = fold.isFolded && generated.outfits.length > 0;
  return {
    generated, setsMade, request, tries, triesLoading, isFormFolded, isPlanReopened,
    keepFormOpen: fold.open, generate, adjust, reopenPlan,
  };
}
