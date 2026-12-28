import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Message } from '../design-system';
import type { MissingField } from '../utils/checkMissingFields';
import { reportFailure } from '../utils/errorReports';
import { askAbout, getAnswerOptions, toItemChange, type ChoiceField } from '../utils/missingFieldAnswers';
import { changeItem } from '../utils/saveItem';
import MaterialQuestion from './MaterialQuestion';
import StockPhotoImage from './StockPhotoImage';

interface ChoiceQuestionProps {
  item: WardrobeItem;
  field: ChoiceField;
  onAnswer: (change: Partial<WardrobeItem>) => void;
  disabled: boolean;
}

const ChoiceQuestion: React.FC<ChoiceQuestionProps> = ({ item, field, onAnswer, disabled }) => (
  <>
    <div className="missing-fields-quiz-question">{askAbout(field, item.title)}</div>
    <div className="missing-fields-quiz-options">
      {getAnswerOptions(field, item.category).map(option => (
        <button
          key={option.value}
          className="quiz-option-button"
          onClick={() => onAnswer(toItemChange(item, field, option.value))}
          disabled={disabled}
        >
          {option.label}
        </button>
      ))}
    </div>
  </>
);

interface DetailQuestionProps {
  item: WardrobeItem;
  field: MissingField;
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  /** Called once the answer is saved, or when the user skips the question. */
  onNext: () => void;
  apiUrl: string;
}

/** Asks for one missing detail of one item. Give it a key, so that each question starts fresh. */
const DetailQuestion: React.FC<DetailQuestionProps> = ({ item, field, onItemUpdated, onNext, apiUrl }) => {
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const answerWith = async (change: Partial<WardrobeItem>) => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await changeItem(item.id, change);
      onItemUpdated({ ...item, ...change });
      onNext();
    } catch (error) {
      reportFailure('Could not save a missing detail', error);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  return (
    <>
      <div className="missing-fields-quiz-item-image">
        <StockPhotoImage item={item} apiUrl={apiUrl} />
      </div>
      {field === 'material' ? (
        <MaterialQuestion item={item} onAnswer={answerWith} disabled={saving} />
      ) : (
        <ChoiceQuestion item={item} field={field} onAnswer={answerWith} disabled={saving} />
      )}
      {saveFailed && <Message tone="error" inline className="missing-fields-quiz-error">That answer wasn't saved. Please try again.</Message>}
      <div className="missing-fields-quiz-actions">
        {field === 'material' ? (
          <button className="skip-button" onClick={() => answerWith({ likelyFabrics: [] })} disabled={saving}>
            Not sure
          </button>
        ) : (
          <button className="skip-button" onClick={onNext} disabled={saving}>
            Skip
          </button>
        )}
      </div>
    </>
  );
};

export default DetailQuestion;
