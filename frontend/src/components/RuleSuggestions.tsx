import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message, Text } from '../design-system';
import type { StyleRuleDraft } from '../hooks/useStyleRules';
import RuleText from './RuleText';
import StyleRuleForm from './StyleRuleForm';

interface RuleSuggestionsProps {
  items: WardrobeItem[];
  apiUrl: string;
  /** Throws an error whose message can be shown. */
  onSuggest: () => Promise<StyleRuleDraft[]>;
  /** Throws an error whose message can be shown. */
  onAdd: (draft: StyleRuleDraft) => Promise<void>;
}

/** Rules drawn from the user's notes. Each one waits here until they add, edit or dismiss it. */
const RuleSuggestions: React.FC<RuleSuggestionsProps> = ({ items, apiUrl, onSuggest, onAdd }) => {
  const [suggestions, setSuggestions] = useState<StyleRuleDraft[]>([]);
  const [foundNone, setFoundNone] = useState(false);
  const [edited, setEdited] = useState<StyleRuleDraft | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const attempt = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Something went wrong. Please try again.');
    } finally {
      setIsBusy(false);
    }
  };
  const askForSuggestions = async () => {
    const suggested = await onSuggest();
    setSuggestions(suggested);
    setFoundNone(suggested.length === 0);
  };
  const drop = (suggestion: StyleRuleDraft) =>
    setSuggestions(current => current.filter(other => other !== suggestion));
  const accept = async (suggestion: StyleRuleDraft, draft: StyleRuleDraft) => {
    await onAdd(draft);
    drop(suggestion);
  };

  const renderSuggestion = (suggestion: StyleRuleDraft) => {
    if (suggestion === edited) {
      return (
        <StyleRuleForm
          items={items}
          apiUrl={apiUrl}
          saved={suggestion}
          onSave={draft => accept(suggestion, draft)}
          onClose={() => setEdited(null)}
        />
      );
    }
    const action = { variant: 'secondary', size: 'small', disabled: isBusy } as const;
    return (
      <>
        <RuleText rule={suggestion} items={items} />
        <div className="style-rule-actions">
          <Button {...action} aria-label={`Add rule: ${suggestion.text}`} onClick={() => attempt(() => accept(suggestion, suggestion))}>
            Add
          </Button>
          <Button {...action} aria-label={`Edit suggestion: ${suggestion.text}`} onClick={() => setEdited(suggestion)}>
            Edit
          </Button>
          <Button {...action} aria-label={`Dismiss suggestion: ${suggestion.text}`} onClick={() => drop(suggestion)}>
            Dismiss
          </Button>
        </div>
      </>
    );
  };

  return (
    <div className="rule-suggestions">
      {suggestions.length > 0 ? (
        <>
          <h3>Suggested from your notes</h3>
          <ul className="style-rules">
            {suggestions.map(suggestion => <li key={suggestion.text}>{renderSuggestion(suggestion)}</li>)}
          </ul>
        </>
      ) : (
        <Button variant="secondary" disabled={isBusy} onClick={() => attempt(askForSuggestions)}>
          {isBusy ? 'Reading your notes...' : 'Suggest rules from my notes'}
        </Button>
      )}
      {foundNone && (
        <Text variant="small">Your notes don't point to a new rule yet. Say why when you like or dislike an outfit, then try again.</Text>
      )}
      {error && <Message tone="error" className="style-rules-error">{error}</Message>}
    </div>
  );
};

export default RuleSuggestions;
