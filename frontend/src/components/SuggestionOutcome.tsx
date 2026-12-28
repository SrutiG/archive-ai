import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Message } from '../design-system';
import { reportFailure } from '../utils/errorReports';
import { countPieces, deleteItems } from '../utils/suggestedPieces';

/** The pieces that were added, or that the user closed the card. */
export type Outcome = WardrobeItem[] | 'dismissed';

interface SuggestionOutcomeProps {
  outcome: Outcome;
  onItemRemoved: (id: string) => void;
  /** Brings back a dismissed card. Returns whether that was saved. */
  onRestore: () => Promise<boolean>;
  onUndone: () => void;
}

/** One line in the place of the card, with a way back. */
const SuggestionOutcome: React.FC<SuggestionOutcomeProps> = ({ outcome, onItemRemoved, onRestore, onUndone }) => {
  const [undoing, setUndoing] = useState(false);
  const [undoFailed, setUndoFailed] = useState(false);

  const undo = async (): Promise<boolean> => {
    if (outcome === 'dismissed') {
      return onRestore();
    }
    try {
      await deleteItems(outcome);
    } catch (error) {
      reportFailure('Could not undo adding suggested pieces', error);
      return false;
    }
    outcome.forEach(({ id }) => onItemRemoved(id));
    return true;
  };

  const handleUndo = async () => {
    setUndoing(true);
    const isUndone = await undo();
    setUndoing(false);
    setUndoFailed(!isUndone);
    if (isUndone) {
      onUndone();
    }
  };

  return (
    <div className="SuggestionOutcome">
      {outcome === 'dismissed' ? (
        <span role="status">Hidden for a month.</span>
      ) : (
        <Message tone="success" inline>{countPieces(outcome.length)} added.</Message>
      )}
      <button type="button" className="SuggestionCard__link" onClick={handleUndo} disabled={undoing}>
        Undo
      </button>
      {undoFailed && <Message tone="error" inline>We couldn't undo that. Please try again.</Message>}
    </div>
  );
};

export default SuggestionOutcome;
