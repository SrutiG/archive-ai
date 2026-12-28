import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message, Text } from '../design-system';
import { type StyleRule, useStyleRules } from '../hooks/useStyleRules';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import LoadError from './LoadError';
import PhraseButtons from './PhraseButtons';
import RuleSuggestions from './RuleSuggestions';
import RuleText from './RuleText';
import StyleRuleForm from './StyleRuleForm';
import './StyleRules.css';

const NEW_RULE = 'new';

/** Each shows another kind of rule. */
const EXAMPLES = [
  'No heels at family lunches',
  'Never black with navy',
  'Always a layer I can take off at the office',
  'Only flat shoes on days I walk a lot',
];

const StyleRules: React.FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { rules, loadFailed, reload, add, change, remove, suggest } = useStyleRules();
  const wardrobe = useWardrobeItems();
  /** The id of the rule whose form is open. */
  const [openRule, setOpenRule] = useState<string | null>(null);
  const [newRuleText, setNewRuleText] = useState('');

  const renderRules = () => {
    if (loadFailed || wardrobe.loadFailed) {
      const retry = () => {
        reload();
        wardrobe.reload();
      };
      return <LoadError message="We couldn't load your rules. What you saved is safe." onRetry={retry} />;
    }
    if (!rules || wardrobe.loading) {
      return <p role="status">Loading your rules...</p>;
    }
    const form = { items: wardrobe.items, apiUrl };
    const closeForm = () => setOpenRule(null);
    const openNewRule = (text = '') => {
      setNewRuleText(text);
      setOpenRule(NEW_RULE);
    };
    return (
      <>
        <ul className="style-rules">
          {rules.map(rule => (
            <li key={rule.id}>
              {openRule === rule.id ? (
                <StyleRuleForm {...form} saved={rule} onSave={draft => change(rule.id, draft)} onClose={closeForm} />
              ) : (
                <SavedRule
                  rule={rule}
                  items={wardrobe.items}
                  onEdit={() => setOpenRule(rule.id)}
                  onDelete={() => remove(rule.id)}
                />
              )}
            </li>
          ))}
        </ul>
        {openRule === NEW_RULE ? (
          <StyleRuleForm {...form} saved={{ text: newRuleText }} onSave={add} onClose={closeForm} />
        ) : (
          <>
            {rules.length === 0 && <ExampleRules onPick={openNewRule} />}
            <Button variant="secondary" onClick={() => openNewRule()}>Add a rule</Button>
          </>
        )}
        <RuleSuggestions {...form} onSuggest={suggest} onAdd={add} />
      </>
    );
  };

  return (
    <>
      <Text variant="description">
        What you always or never want in an outfit. Every new outfit takes these into account.
      </Text>
      <div className="style-rules-list">{renderRules()}</div>
    </>
  );
};

const ExampleRules: React.FC<{ onPick: (text: string) => void }> = ({ onPick }) => (
  <div className="example-rules">
    <h3>You have no rules yet</h3>
    <p>Tap an example to start from it. You can change the words before you save.</p>
    <PhraseButtons label="Example rules" phrases={EXAMPLES} onPick={onPick} />
  </div>
);

interface SavedRuleProps {
  rule: StyleRule;
  items: WardrobeItem[];
  onEdit: () => void;
  /** Throws an error whose message can be shown. */
  onDelete: () => Promise<void>;
}

const SavedRule: React.FC<SavedRuleProps> = ({ rule, items, onEdit, onDelete }) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await onDelete();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to delete your rule');
      setIsDeleting(false);
    }
  };

  return (
    <>
      <RuleText rule={rule} items={items} />
      {error && <Message tone="error" className="style-rules-error">{error}</Message>}
      <div className="style-rule-actions">
        <Button variant="secondary" size="small" disabled={isDeleting} aria-label={`Edit rule: ${rule.text}`} onClick={onEdit}>
          Edit
        </Button>
        <Button variant="secondary" size="small" disabled={isDeleting} aria-label={`Delete rule: ${rule.text}`} onClick={handleDelete}>
          Delete
        </Button>
      </div>
    </>
  );
};

export default StyleRules;
