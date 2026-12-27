import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { apiPut } from '../utils/api';
import { checkMissingFields } from '../utils/checkMissingFields';
import { getAnswerOptions, toItemChange } from '../utils/missingFieldAnswers';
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

  const handleAnswer = async (answer: string) => {
    const change = toItemChange(item, question.field, answer);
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
          <div className="missing-fields-quiz-question">
            What's the {question.field} of {item.title}?
          </div>
          <div className="missing-fields-quiz-options">
            {getAnswerOptions(question.field, item.category).map(option => (
              <button
                key={option.value}
                className="quiz-option-button"
                onClick={() => handleAnswer(option.value)}
                disabled={saving}
              >
                {option.label}
              </button>
            ))}
          </div>
          {saveFailed && <p role="alert">That answer wasn't saved. Please try again.</p>}
          <div className="missing-fields-quiz-actions">
            <button className="skip-button" onClick={showNextQuestion} disabled={saving}>
              Skip
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export default MissingFieldsQuiz;
