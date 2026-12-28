import React, { useState } from 'react';
import './PieceSuggestions.css';
import type { WardrobeItem } from '../App';
import { usePieceSuggestions } from '../hooks/usePieceSuggestions';
import SuggestionCard from './SuggestionCard';
import SuggestionOutcome from './SuggestionOutcome';

interface PieceSuggestionsProps {
  itemCount: number;
  onItemsAdded: (items: WardrobeItem[]) => void;
  onItemRemoved: (id: string) => void;
}

/** Reminds the user of pieces that they may own but have not added. After an answer, it stays away until the next visit. */
const PieceSuggestions: React.FC<PieceSuggestionsProps> = ({ itemCount, onItemsAdded, onItemRemoved }) => {
  const { suggestions, setNotOwned, setDismissed } = usePieceSuggestions(itemCount);
  const [outcome, setOutcome] = useState<WardrobeItem[] | 'dismissed' | null>(null);

  if (outcome) {
    return (
      <SuggestionOutcome
        outcome={outcome}
        onItemRemoved={onItemRemoved}
        onRestore={() => setDismissed(false)}
        onUndone={() => setOutcome(null)}
      />
    );
  }
  if (!suggestions || suggestions.kinds.length === 0) {
    return null;
  }

  const handleDismiss = async () => {
    const isSaved = await setDismissed(true);
    if (isSaved) {
      setOutcome('dismissed');
    }
    return isSaved;
  };

  return (
    <SuggestionCard
      suggestions={suggestions}
      onNotOwned={setNotOwned}
      onDismiss={handleDismiss}
      onItemsAdded={onItemsAdded}
      onDone={setOutcome}
    />
  );
};

export default PieceSuggestions;
