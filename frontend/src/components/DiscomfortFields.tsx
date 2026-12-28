import React from 'react';
import { DISCOMFORT_CHOICES, WEARABLE_WHEN_CHOICES } from '../constants/comfort';
import type { ItemFormValues } from '../utils/itemForm';
import ChoiceChips from './ChoiceChips';
import MultiChoiceChips from './MultiChoiceChips';

export type DiscomfortValues = Pick<ItemFormValues, 'discomforts' | 'wearableWhen'>;

interface DiscomfortFieldsProps {
  values: DiscomfortValues;
  onChange: (change: Partial<DiscomfortValues>) => void;
  disabled: boolean;
}

/** Why a piece is comfortable for only a few minutes, and when it may still be worn. */
const DiscomfortFields: React.FC<DiscomfortFieldsProps> = ({ values, onChange, disabled }) => (
  <>
    <MultiChoiceChips
      label="What bothers you?"
      choices={DISCOMFORT_CHOICES}
      values={values.discomforts}
      onChange={discomforts => onChange({ discomforts })}
      otherPlaceholder="What else bothers you?"
      disabled={disabled}
    />
    <ChoiceChips
      name="wearableWhen"
      label="When is it OK?"
      choices={WEARABLE_WHEN_CHOICES}
      value={values.wearableWhen}
      onChange={wearableWhen => onChange({ wearableWhen })}
      onClear={() => onChange({ wearableWhen: '' })}
      disabled={disabled}
    />
  </>
);

export default DiscomfortFields;
