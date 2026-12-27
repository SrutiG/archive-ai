import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiPut } from '../utils/api';
import { checkMissingFields } from '../utils/checkMissingFields';
import { getAnswerOptions, toItemChange, type ChoiceField } from '../utils/missingFieldAnswers';
import MaterialQuestion from './MaterialQuestion';
import { Message } from '../design-system';
import StockPhotoImage from './StockPhotoImage';
import { reportFailure } from '../utils/errorReports';
import './MissingFieldsButton.css';

const listQuestions = (items: WardrobeItem[]) =>
  checkMissingFields(items).flatMap(({ item, missingFields }) => missingFields.map(field => ({ itemId: item.id, field })));

async function saveChange(itemId: string, change: Partial<WardrobeItem>): Promise<void> {
  const response = await apiPut(`/api/items/${itemId}`, change);
  if (!response.ok) {
    throw new Error(`Saving the answer failed with status ${response.status}`);
  }
}

interface ChoiceQuestionProps {
  item: WardrobeItem;
  field: ChoiceField;
  onAnswer: (change: Partial<WardrobeItem>) => void;
  disabled: boolean;
}

const ChoiceQuestion: React.FC<ChoiceQuestionProps> = ({ item, field, onAnswer, disabled }) => (
  <>
    <div className="missing-fields-quiz-question">
      What's the {field} of {item.title}?
    </div>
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

interface MissingFieldsQuizProps {
  intro: string;
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  onClose: () => void;
  apiUrl: string;
}

/** Asks for the details that these items miss, one at a time. */
const MissingFieldsQuiz: React.FC<MissingFieldsQuizProps> = ({ intro, items, onItemUpdated, onClose, apiUrl }) => {
  // Listed once, when the quiz opens, so that answers do not shift the questions still to come
  const [questions] = useState(() => listQuestions(items));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const question = questions[currentIndex];
  const item = items.find(({ id }) => id === question?.itemId);

  if (!item) {
    return null;
  }

  const showNextQuestion = () => {
    setSaveFailed(false);
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };

  const answerWith = async (change: Partial<WardrobeItem>) => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await saveChange(item.id, change);
      onItemUpdated({ ...item, ...change });
      showNextQuestion();
    } catch (error) {
      reportFailure('Could not save a missing detail', error);
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="missing-fields-overlay" onClick={onClose} />
      <div className="missing-fields-quiz" role="dialog" aria-modal="true" aria-label="Missing details">
        <div className="missing-fields-quiz-header">
          <button className="close-button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="missing-fields-quiz-content">
          <div className="missing-fields-quiz-description">{intro}</div>
          <div className="missing-fields-quiz-progress">
            <div className="progress-bar">
              <div className="progress-fill" style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} />
            </div>
            <div className="progress-text">
              {currentIndex + 1} of {questions.length}
            </div>
          </div>
          <div className="missing-fields-quiz-item-image">
            <StockPhotoImage item={item} apiUrl={apiUrl} />
          </div>
          {question.field === 'material' ? (
            <MaterialQuestion
              key={item.id}
              title={item.title}
              likelyFabrics={item.likelyFabrics ?? []}
              onAnswer={answerWith}
              disabled={saving}
            />
          ) : (
            <ChoiceQuestion item={item} field={question.field} onAnswer={answerWith} disabled={saving} />
          )}
          {saveFailed && <Message tone="error" inline className="missing-fields-quiz-error">That answer wasn't saved. Please try again.</Message>}
          <div className="missing-fields-quiz-actions">
            {question.field === 'material' ? (
              <button className="skip-button" onClick={() => answerWith({ likelyFabrics: [] })} disabled={saving}>
                Not sure
              </button>
            ) : (
              <button className="skip-button" onClick={showNextQuestion} disabled={saving}>
                Skip
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default MissingFieldsQuiz;
