import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { StyleRuleDraft } from '../hooks/useStyleRules';
import ItemAutocomplete from './ItemAutocomplete';

const MAX_TEXT_LENGTH = 200;
const MAX_ITEMS_PER_SIDE = 20;

interface StyleRuleFormProps {
  /** What the form starts with. */
  saved?: StyleRuleDraft;
  items: WardrobeItem[];
  apiUrl: string;
  /** Throws an error whose message can be shown. */
  onSave: (draft: StyleRuleDraft) => Promise<void>;
  onClose: () => void;
}

const StyleRuleForm: React.FC<StyleRuleFormProps> = ({ saved, items, apiUrl, onSave, onClose }) => {
  const findItems = (ids: string[] = []) => items.filter(item => ids.includes(item.id));
  const [text, setText] = useState(saved?.text ?? '');
  const [firstItems, setFirstItems] = useState(() => findItems(saved?.neverTogether?.[0]));
  const [secondItems, setSecondItems] = useState(() => findItems(saved?.neverTogether?.[1]));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOneSideEmpty = (firstItems.length === 0) !== (secondItems.length === 0);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isOneSideEmpty) {
      setError('Choose items for both sides, or for neither.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const neverTogether: StyleRuleDraft['neverTogether'] =
        firstItems.length > 0 ? [firstItems.map(item => item.id), secondItems.map(item => item.id)] : undefined;
      await onSave({ text, neverTogether });
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to save your rule');
      setIsSaving(false);
    }
  };

  const itemPicker = { items, apiUrl, maxItems: MAX_ITEMS_PER_SIDE, disabled: isSaving };

  return (
    <form onSubmit={handleSubmit} className="style-rule-form">
      <div className="form-group">
        <label htmlFor="ruleText">Rule</label>
        <input
          type="text"
          id="ruleText"
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder="No platform heels at family lunches"
          maxLength={MAX_TEXT_LENGTH}
          required
          disabled={isSaving}
        />
      </div>
      <fieldset>
        <legend className="ds-label">Items to keep apart (optional)</legend>
        <small>You will never be shown an outfit that has an item from both lists.</small>
        <div className="form-group">
          <label htmlFor="ruleFirstItems">Never wear</label>
          <ItemAutocomplete {...itemPicker} id="ruleFirstItems" selectedItems={firstItems} onItemsChange={setFirstItems} />
        </div>
        <div className="form-group">
          <label htmlFor="ruleSecondItems">With</label>
          <ItemAutocomplete {...itemPicker} id="ruleSecondItems" selectedItems={secondItems} onItemsChange={setSecondItems} />
        </div>
      </fieldset>
      {error && <Message tone="error" className="style-rules-error">{error}</Message>}
      <div className="style-rule-actions">
        <Button type="submit" disabled={isSaving || !text.trim()}>{isSaving ? 'Saving...' : 'Save rule'}</Button>
        <Button type="button" variant="secondary" disabled={isSaving} onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
};

export default StyleRuleForm;
