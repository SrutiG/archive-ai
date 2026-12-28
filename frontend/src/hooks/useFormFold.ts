import { useState } from 'react';

/** Folds the outfit form away once its outfits are there, unless the user went on writing the next plan meanwhile. */
export function useFormFold() {
  const [state, setState] = useState<'folded' | 'open' | 'making'>('folded');

  return {
    isFolded: state === 'folded',
    open: () => setState('open'),
    startMaking: () => setState('making'),
    /** Leaves the form as it is after a change to a set, which is not made from the form. */
    finishMaking: (hasOutfits: boolean) => {
      const next = hasOutfits ? 'folded' : 'open';
      setState(current => (current === 'making' ? next : current));
    },
  };
}
