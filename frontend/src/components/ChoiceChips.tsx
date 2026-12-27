import React, { useState } from 'react';
import './ChoiceChips.css';
import type { Choice } from '../utils/appearanceChoices';

interface ChoiceChipsProps {
  name: string;
  label: string;
  choices: readonly Choice[];
  value?: string;
  onChange: (value: string) => void;
  /** Leave out when one of the choices must be picked. */
  onClear?: () => void;
  hint?: string;
  disabled: boolean;
}

/** One pick from a short list. A saved value that is not in the list is offered too, so that it is not lost. */
const ChoiceChips: React.FC<ChoiceChipsProps> = ({ name, label, choices, value, onChange, onClear, hint, disabled }) => {
  const [savedValue] = useState(value);
  const isListed = !savedValue || choices.some(choice => choice.value === savedValue);
  const offered = isListed ? choices : [{ value: savedValue }, ...choices];

  return (
    <fieldset className="ChoiceChips" disabled={disabled}>
      <legend>{label}</legend>
      {hint && <small>{hint}</small>}
      <div className="ChoiceChips__options">
        {offered.map(choice => (
          <label key={choice.value}>
            <input
              type="radio"
              name={name}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            {'swatch' in choice && <span className="ChoiceChips__swatch" style={{ background: choice.swatch }} />}
            {choice.value}
          </label>
        ))}
        {onClear && value && (
          <button type="button" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`}>
            Clear
          </button>
        )}
      </div>
    </fieldset>
  );
};

export default ChoiceChips;
