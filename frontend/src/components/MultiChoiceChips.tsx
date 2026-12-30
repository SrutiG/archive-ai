import React, { useState } from 'react';
import './ChoiceChips.css';
import type { Choice } from '../utils/appearanceChoices';

interface MultiChoiceChipsProps {
  label: string;
  hint?: string;
  choices: readonly Choice[];
  /** May hold one value that is not a choice: what the user typed under Other. */
  values: string[];
  onChange: (values: string[]) => void;
  max?: number;
  /** Adds an Other chip with a text box. */
  otherPlaceholder?: string;
  disabled?: boolean;
}

/** Any number of picks from a list. */
const MultiChoiceChips: React.FC<MultiChoiceChipsProps> = ({
  label,
  hint,
  choices,
  values,
  onChange,
  max = Infinity,
  otherPlaceholder,
  disabled,
}) => {
  const picked = values.filter(value => choices.some(choice => choice.value === value));
  const typed = values.find(value => !picked.includes(value)) ?? '';
  const [isOtherOpen, setIsOtherOpen] = useState(typed !== '');

  const withTyped = (text: string) => (text ? [...picked, text] : picked);

  const toggle = (value: string) => {
    const next = picked.includes(value) ? picked.filter(other => other !== value) : [...picked, value];
    onChange(typed ? [...next, typed] : next);
  };

  const toggleOther = () => {
    if (isOtherOpen) onChange(picked);
    setIsOtherOpen(!isOtherOpen);
  };

  return (
    <fieldset className="ChoiceChips" disabled={disabled}>
      <legend className="ds-label">{label}</legend>
      {hint && <small>{hint}</small>}
      <div className="ChoiceChips__options">
        {choices.map(({ value, label: choiceLabel = value, swatch }) => {
          const isPicked = picked.includes(value);
          return (
            <label key={value}>
              <input
                type="checkbox"
                checked={isPicked}
                onChange={() => toggle(value)}
                disabled={!isPicked && picked.length >= max}
              />
              {swatch && <span className="ChoiceChips__swatch" style={{ background: swatch }} />}
              {choiceLabel}
            </label>
          );
        })}
        {otherPlaceholder && (
          <label>
            <input type="checkbox" checked={isOtherOpen} onChange={toggleOther} />
            Other
          </label>
        )}
      </div>
      {isOtherOpen && (
        <input
          type="text"
          className="ChoiceChips__other"
          aria-label={`${label} Other`}
          placeholder={otherPlaceholder}
          value={typed}
          onChange={event => onChange(withTyped(event.target.value))}
          maxLength={200}
        />
      )}
    </fieldset>
  );
};

export default MultiChoiceChips;
