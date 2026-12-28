import React from 'react';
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
  /** One bar instead of separate chips, for a short scale such as safe to bold. */
  isJoined?: boolean;
  disabled?: boolean;
}

/** One pick from a short list. */
const ChoiceChips: React.FC<ChoiceChipsProps> = ({ name, label, choices, value, onChange, onClear, hint, isJoined, disabled }) => (
  <fieldset className={isJoined ? 'ChoiceChips ChoiceChips--joined' : 'ChoiceChips'} disabled={disabled}>
    <legend>{label}</legend>
    {onClear && value && (
      <button type="button" className="ChoiceChips__clear" onClick={onClear} aria-label={`Clear ${label.toLowerCase()}`}>
        Clear
      </button>
    )}
    {hint && <small>{hint}</small>}
    <div className="ChoiceChips__options">
      {choices.map(choice => (
        <label key={choice.value}>
          <input
            type="radio"
            name={name}
            checked={value === choice.value}
            onChange={() => onChange(choice.value)}
          />
          {choice.swatch && <span className="ChoiceChips__swatch" style={{ background: choice.swatch }} />}
          {choice.label ?? choice.value}
        </label>
      ))}
    </div>
  </fieldset>
);

export default ChoiceChips;
