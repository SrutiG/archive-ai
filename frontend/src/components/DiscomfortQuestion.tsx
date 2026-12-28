import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { reportFailure } from '../utils/errorReports';
import { changeItem } from '../utils/saveItem';
import DiscomfortFields, { type DiscomfortValues } from './DiscomfortFields';
import StockPhotoImage from './StockPhotoImage';

interface DiscomfortQuestionProps {
  item: WardrobeItem;
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  onNext: () => void;
  apiUrl: string;
}

/** Follows up on a piece that is comfortable for only a few minutes. Give it a key, so that each piece starts fresh. */
const DiscomfortQuestion: React.FC<DiscomfortQuestionProps> = ({ item, onItemUpdated, onNext, apiUrl }) => {
  const [values, setValues] = useState<DiscomfortValues>({ discomforts: [], wearableWhen: '' });
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const isAnswered = values.discomforts.length > 0 || values.wearableWhen !== '';

  const save = async () => {
    setSaving(true);
    setSaveFailed(false);
    const change = values as Partial<WardrobeItem>;
    try {
      await changeItem(item.id, change);
      onItemUpdated({ ...item, ...change });
      onNext();
    } catch (error) {
      reportFailure('Could not save what bothers the user', error);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="missing-fields-quiz-item-image">
        <StockPhotoImage item={item} apiUrl={apiUrl} />
      </div>
      <div className="missing-fields-quiz-question">What about your {item.title}?</div>
      <DiscomfortFields
        kind={item}
        values={values}
        onChange={change => setValues({ ...values, ...change })}
        disabled={saving}
      />
      {saveFailed && <Message tone="error" inline className="missing-fields-quiz-error">That answer wasn't saved. Please try again.</Message>}
      <div className="missing-fields-quiz-actions">
        <Button onClick={save} disabled={saving || !isAnswered}>Save</Button>
        <button className="skip-button" onClick={onNext} disabled={saving}>Skip</button>
      </div>
    </>
  );
};

export default DiscomfortQuestion;
