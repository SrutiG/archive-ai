import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { MissingField } from '../utils/checkMissingFields';
import { reportFailure } from '../utils/errorReports';
import { askAbout, getAnswerOptions, toItemChange, type ChoiceField } from '../utils/missingFieldAnswers';
import { isOnlyForHotDaysOrNot } from '../utils/questionFit';
import { changeItem } from '../utils/saveItem';
import { toWeatherChange, WEATHERS } from '../utils/wornInWeather';
import MaterialQuestion from './MaterialQuestion';
import MultiChoiceChips from './MultiChoiceChips';
import StockPhotoImage from './StockPhotoImage';

interface ChoiceQuestionProps {
  item: WardrobeItem;
  field: ChoiceField;
  onAnswer: (change: Partial<WardrobeItem>) => void;
  disabled: boolean;
}

const ChoiceQuestion: React.FC<ChoiceQuestionProps> = ({ item, field, onAnswer, disabled }) => (
  <>
    <div className="missing-fields-quiz-question">{askAbout(field, item)}</div>
    <div className="missing-fields-quiz-options">
      {getAnswerOptions(field, item).map(option => (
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
  const [pickedWeathers, setPickedWeathers] = useState<string[]>([]);
  const asksForWeathers = field === 'warmth' && !isOnlyForHotDaysOrNot(item);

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
      {field === 'material' && <MaterialQuestion item={item} onAnswer={answerWith} disabled={saving} />}
      {asksForWeathers && (
        <>
          <div className="missing-fields-quiz-question">When would you wear your {item.title}?</div>
          <MultiChoiceChips label="Pick all that fit" choices={WEATHERS} values={pickedWeathers} onChange={setPickedWeathers} disabled={saving} />
        </>
      )}
      {field !== 'material' && !asksForWeathers && (
        <ChoiceQuestion item={item} field={field} onAnswer={answerWith} disabled={saving} />
      )}
      {saveFailed && <Message tone="error" inline className="missing-fields-quiz-error">That answer wasn't saved. Please try again.</Message>}
      <div className="missing-fields-quiz-actions">
        {asksForWeathers && (
          <Button onClick={() => answerWith(toWeatherChange(pickedWeathers))} disabled={saving || pickedWeathers.length === 0}>
            Save
          </Button>
        )}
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
