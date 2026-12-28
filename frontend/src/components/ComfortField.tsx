import React, { useState } from 'react';
import './ComfortField.css';
import { COMFORT_CHOICES, getWearableWhenChoices } from '../constants/comfort';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ItemFormValues } from '../utils/itemForm';
import ChoiceChips from './ChoiceChips';
import DiscomfortFields from './DiscomfortFields';

type ComfortValues = Pick<ItemFormValues, 'category' | 'subCategory' | 'comfort' | 'discomforts' | 'wearableWhen'>;

const NO_REASONS = { discomforts: [], wearableWhen: '' };

/** "Digs in, heavy. OK for something special." */
function summarizeReasons({ discomforts, wearableWhen, ...kind }: ComfortValues): string {
  const bothers = discomforts.join(', ');
  const sentences = [
    bothers && bothers[0].toUpperCase() + bothers.slice(1).toLowerCase(),
    getWearableWhenChoices(kind, wearableWhen).find(({ value }) => value === wearableWhen)?.summary,
  ].filter(Boolean);
  return sentences.length > 0 ? `${sentences.join('. ')}.` : 'No reason added.';
}

interface ComfortFieldProps {
  values: ComfortValues;
  onChange: ChangeItem;
  disabled: boolean;
}

/** One row for most pieces. The reasons fold into a line, so that the form stays short. */
const ComfortField: React.FC<ComfortFieldProps> = ({ values, onChange, disabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const isUncomfortable = values.comfort === 'few-minutes';

  const pickComfort = (picked: string) => {
    const becomesUncomfortable = picked === 'few-minutes';
    onChange(becomesUncomfortable ? { comfort: picked } : { comfort: picked, ...NO_REASONS });
    setIsOpen(becomesUncomfortable);
  };

  return (
    <div className="ComfortField">
      <ChoiceChips
        name="comfort"
        label="How long is it comfortable to wear?"
        choices={COMFORT_CHOICES}
        value={values.comfort}
        onChange={pickComfort}
        isJoined
        disabled={disabled}
      />
      {isUncomfortable && !isOpen && (
        <p className="ComfortField__summary">
          {summarizeReasons(values)}
          <button type="button" onClick={() => setIsOpen(true)} aria-label="Change what bothers you" disabled={disabled}>
            Change
          </button>
        </p>
      )}
      {isUncomfortable && isOpen && (
        <DiscomfortFields
          key={`${values.category} ${values.subCategory}`}
          kind={values}
          values={values}
          onChange={onChange}
          disabled={disabled}
        />
      )}
    </div>
  );
};

export default ComfortField;
