import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { SuggestedKind, Suggestions } from '../hooks/usePieceSuggestions';
import { addPicks, countPieces, NO_ANSWER, picksFor, type KindAnswer } from '../utils/suggestedPieces';
import SuggestedKindChoices from './SuggestedKindChoices';

const headingFor = ({ reason, city }: Suggestions): string => {
  if (reason === 'cold') return `It's cold in ${city}`;
  if (reason === 'hot') return `It's hot in ${city}`;
  return 'Do you own any of these?';
};

interface SuggestionCardProps {
  suggestions: Suggestions;
  /** Returns whether it was saved, and so does `onDismiss`. */
  onNotOwned: (kindId: string, isNotOwned: boolean) => Promise<boolean>;
  onDismiss: () => Promise<boolean>;
  onItemsAdded: (items: WardrobeItem[]) => void;
  /** Called once everything that was picked is added. */
  onDone: (added: WardrobeItem[]) => void;
}

/** "Earrings, sunglasses, belts" */
const listKinds = (kinds: SuggestedKind[]): string => {
  const names = kinds.map(({ name }) => name).join(', ');
  return names.charAt(0) + names.slice(1).toLowerCase();
};

/** Starts closed, because the wardrobe is below it. */
const SuggestionCard: React.FC<SuggestionCardProps> = ({ suggestions, onNotOwned, onDismiss, onItemsAdded, onDone }) => {
  const [answers, setAnswers] = useState<Record<string, KindAnswer>>({});
  const [isOpen, setIsOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answerTo = (kind: SuggestedKind) => answers[kind.id] ?? NO_ANSWER;
  const picks = suggestions.kinds.flatMap(kind => picksFor(kind, answerTo(kind)));

  const change = (kind: SuggestedKind, changes: Partial<KindAnswer>) =>
    setAnswers(current => ({ ...current, [kind.id]: { ...(current[kind.id] ?? NO_ANSWER), ...changes } }));

  const handleNotOwned = async (kind: SuggestedKind, isNotOwned: boolean) => {
    change(kind, { isNotOwned });
    const isSaved = await onNotOwned(kind.id, isNotOwned);
    setError(isSaved ? null : "We couldn't save your answer. Please try again.");
    if (!isSaved) {
      change(kind, { isNotOwned: !isNotOwned });
    }
  };

  const handleDismiss = async () => {
    if (!(await onDismiss())) {
      setError("We couldn't hide this. Please try again.");
    }
  };

  const handleAdd = async () => {
    setAdding(true);
    setError(null);
    const { added, failedLabels } = await addPicks(picks);
    setAdding(false);
    onItemsAdded(added);
    if (failedLabels.length === 0) {
      onDone(added);
      return;
    }
    setAnswers({});
    setError(`We couldn't add ${failedLabels.join(', ')}. Please try again.`);
  };

  return (
    <section className="SuggestionCard" aria-label="Suggestions">
      <button type="button" className="SuggestionCard__close" onClick={handleDismiss} aria-label="Dismiss suggestions">
        ×
      </button>
      <h2>{headingFor(suggestions)}</h2>
      <p>{isOpen ? "Tap what you own, and we'll add it." : listKinds(suggestions.kinds)}</p>
      {isOpen && suggestions.kinds.map(kind => (
        <SuggestedKindChoices
          key={kind.id}
          kind={kind}
          answer={answerTo(kind)}
          onChange={changes => change(kind, changes)}
          onNotOwned={isNotOwned => handleNotOwned(kind, isNotOwned)}
          disabled={adding}
        />
      ))}
      {error && <Message tone="error" inline>{error}</Message>}
      {isOpen ? (
        <Button variant="primary" size="medium" onClick={handleAdd} disabled={adding || picks.length === 0}>
          {adding ? 'Adding...' : `Add ${picks.length === 0 ? 'to my wardrobe' : countPieces(picks.length)}`}
        </Button>
      ) : (
        <Button variant="secondary" size="medium" onClick={() => setIsOpen(true)} className="SuggestionCard__open">
          Tap what I own
        </Button>
      )}
      {suggestions.city && (
        <small>
          Weather by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a>
        </small>
      )}
    </section>
  );
};

export default SuggestionCard;
