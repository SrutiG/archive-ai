import React, { useState } from 'react';
import './OutfitAdjustments.css';
import { Button, Heading, Message } from '../design-system';
import { describeTries, type OutfitTries } from '../hooks/useOutfitTries';
import type { OutfitPlan } from '../utils/outfitPlan';
import { planAdjustments } from '../utils/planAdjustments';

interface OutfitAdjustmentsProps {
  /** What the outfits on the page were made for. */
  plan: OutfitPlan;
  tries?: OutfitTries;
  isGenerating: boolean;
  error: string | null;
  onAdjust: (plan: OutfitPlan) => void;
}

/** Makes a new set from the same plan with one thing changed. */
const OutfitAdjustments: React.FC<OutfitAdjustmentsProps> = ({ plan, tries, isGenerating, error, onAdjust }) => {
  const [hasAdjusted, setHasAdjusted] = useState(false);
  const isOutOfTries = tries?.remaining === 0;

  const adjust = (adjusted: OutfitPlan) => {
    setHasAdjusted(true);
    onAdjust(adjusted);
  };

  return (
    <section className="OutfitAdjustments" aria-label="Not quite right?">
      <Heading level={3}>Not quite right?</Heading>
      <div className="OutfitAdjustments__options">
        {planAdjustments(plan).map(adjustment => (
          <Button
            key={adjustment.label}
            variant="secondary"
            size="small"
            onClick={() => adjust(adjustment.plan)}
            disabled={isGenerating || isOutOfTries}
          >
            {adjustment.label}
          </Button>
        ))}
      </div>
      <p role="status">{describeStatus(isGenerating, tries)}</p>
      {/* The form shows it too, but that is off the screen from here */}
      {hasAdjusted && error && <Message tone="error">{error}</Message>}
    </section>
  );
};

function describeStatus(isGenerating: boolean, tries?: OutfitTries): string {
  if (isGenerating) return 'Making 5 new outfits. This takes 10 to 25 seconds.';
  if (!tries) return 'Pick one for 5 new outfits.';
  const left = describeTries(tries.remaining);
  return tries.remaining === 0 ? left : `Pick one for 5 new outfits. ${left}.`;
}

export default OutfitAdjustments;
