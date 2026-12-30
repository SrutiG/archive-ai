import React, { useEffect, useRef } from 'react';
import './DislikedOutfit.css';
import { Message } from '../design-system';

interface DislikedOutfitProps {
  number: number;
  /** Whether the user said what was off. The stylist learns only from dislikes with a reason. */
  hasReason: boolean;
  /** Whether it was disliked just now. Then it takes the focus, which also brings it into view. */
  isNew: boolean;
  isUndoing: boolean;
  error?: string;
  onUndo: () => void;
  /** What to change on the pieces because of the reason. */
  itemUpdates?: React.ReactNode;
}

/** What is left of an outfit once the user has disliked it. */
const DislikedOutfit: React.FC<DislikedOutfitProps> = ({ number, hasReason, isNew, isUndoing, error, onUndo, itemUpdates }) => {
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (isNew) line.current?.focus();
  }, [isNew]);

  return (
    <article className="DislikedOutfit">
      <p ref={line} tabIndex={-1}>
        <strong>Outfit {number}: dislike saved.</strong>
        {hasReason && ' Your next outfits will take what you said into account.'}
      </p>
      <button type="button" onClick={onUndo} disabled={isUndoing} aria-label={`Undo the dislike of outfit ${number}`}>
        Undo
      </button>
      {error && <Message tone="error" inline>{error}</Message>}
      {itemUpdates}
    </article>
  );
};

export default DislikedOutfit;
