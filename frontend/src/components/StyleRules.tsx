import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, SectionHeader, Text } from '../design-system';
import { type StyleRule, useStyleRules } from '../hooks/useStyleRules';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import LoadError from './LoadError';
import StyleRuleForm from './StyleRuleForm';
import './StyleRules.css';

const NEW_RULE = 'new';

const StyleRules: React.FC<{ apiUrl: string }> = ({ apiUrl }) => {
  const { rules, loadFailed, reload, add, change, remove } = useStyleRules();
  const wardrobe = useWardrobeItems();
  /** The id of the rule whose form is open. */
  const [openRule, setOpenRule] = useState<string | null>(null);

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
    const form = { items: wardrobe.items, apiUrl, onClose: () => setOpenRule(null) };
    return (
      <>
        <ul className="style-rules">
          {rules.map(rule => (
            <li key={rule.id}>
              {openRule === rule.id ? (
                <StyleRuleForm {...form} saved={rule} onSave={draft => change(rule.id, draft)} />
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
          <StyleRuleForm {...form} onSave={add} />
        ) : (
          <Button variant="secondary" onClick={() => setOpenRule(NEW_RULE)}>Add a rule</Button>
        )}
      </>
    );
  };

  return (
    <section className="form-section style-rules-section">
      <SectionHeader
        title="Style Rules"
        description="What you always or never want in an outfit. Every new outfit takes these into account."
      />
      {renderRules()}
    </section>
  );
};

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
  const [firstTitles, secondTitles] = (rule.neverTogether ?? []).map(ids =>
    items.filter(item => ids.includes(item.id)).map(item => item.title).join(', ')
  );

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
      <Text>{rule.text}</Text>
      {firstTitles && secondTitles && (
        <Text variant="small">Never {firstTitles} with {secondTitles}</Text>
      )}
      {error && <div className="error-message" role="alert">{error}</div>}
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
