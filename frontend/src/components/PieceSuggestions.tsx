import React from 'react';
import './PieceSuggestions.css';
import type { WardrobeItem } from '../App';
import { usePieceSuggestions } from '../hooks/usePieceSuggestions';
import SuggestionCard from './SuggestionCard';
import SuggestionOutcome, { type Outcome } from './SuggestionOutcome';

interface PieceSuggestionsProps {
  itemCount: number;
  outcome: Outcome | null;
  onOutcome: (outcome: Outcome | null) => void;
  onItemsAdded: (items: WardrobeItem[]) => void;
  onItemRemoved: (id: string) => void;
}

/** Reminds the user of pieces that they may own but have not added. After an answer, it stays away until the next visit. */
const PieceSuggestions: React.FC<PieceSuggestionsProps> = props => {
  const { itemCount, outcome, onOutcome, onItemsAdded, onItemRemoved } = props;
  const { suggestions, setNotOwned, setDismissed } = usePieceSuggestions(itemCount);

  if (outcome) {
    return (
      <SuggestionOutcome
        outcome={outcome}
        onItemRemoved={onItemRemoved}
        onRestore={() => setDismissed(false)}
        onUndone={() => onOutcome(null)}
      />
    );
  }
  if (!suggestions || suggestions.kinds.length === 0) {
    return null;
  }

  const handleDismiss = async () => {
    const isSaved = await setDismissed(true);
    if (isSaved) {
      onOutcome('dismissed');
    }
    return isSaved;
  };

  return (
    <SuggestionCard
      suggestions={suggestions}
      onNotOwned={setNotOwned}
      onDismiss={handleDismiss}
      onItemsAdded={onItemsAdded}
      onDone={onOutcome}
    />
  );
};

export default PieceSuggestions;
