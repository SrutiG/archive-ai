import React, { useState } from 'react';
import { getWearableWhenChoices } from '../constants/comfort';
import { getDiscomfortChoices } from '../constants/discomforts';
import type { ItemFormValues } from '../utils/itemForm';
import type { ItemKind } from '../utils/questionFit';
import ChoiceChips from './ChoiceChips';
import MultiChoiceChips from './MultiChoiceChips';

export type DiscomfortValues = Pick<ItemFormValues, 'discomforts' | 'wearableWhen'>;

interface DiscomfortFieldsProps {
  kind: ItemKind;
  values: DiscomfortValues;
  onChange: (change: Partial<DiscomfortValues>) => void;
  disabled: boolean;
}

/**
 * Why a piece is comfortable for only a few minutes, and when it may still be worn. Give it a key for
 * the kind of item, because the choices depend on it.
 */
const DiscomfortFields: React.FC<DiscomfortFieldsProps> = ({ kind, values, onChange, disabled }) => {
  // As they were at first, so that a choice stays in view after it is cleared
  const [saved] = useState(values);

  return (
    <>
      <MultiChoiceChips
        label="What bothers you?"
        choices={getDiscomfortChoices(kind, saved.discomforts)}
        values={values.discomforts}
        onChange={discomforts => onChange({ discomforts })}
        otherPlaceholder="What else bothers you?"
        disabled={disabled}
      />
      <ChoiceChips
        name="wearableWhen"
        label="When is it OK?"
        choices={getWearableWhenChoices(kind, saved.wearableWhen)}
        value={values.wearableWhen}
        onChange={wearableWhen => onChange({ wearableWhen })}
        onClear={() => onChange({ wearableWhen: '' })}
        disabled={disabled}
      />
    </>
  );
};

export default DiscomfortFields;
