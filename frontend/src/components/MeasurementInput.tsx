import React, { useState } from 'react';
import { roundTo } from '../utils/profileUnits';

interface MeasurementInputProps {
  id: string;
  label: string;
  value?: number;
  onChange: (value: number | undefined) => void;
  unit: string;
  /** Whole numbers only, unless this is set. */
  allowDecimal?: boolean;
  disabled: boolean;
}

/** A number with its unit. Keeps the text as typed, because "28." on the way to "28.5" is not the number yet. */
const MeasurementInput: React.FC<MeasurementInputProps> = ({
  id,
  label,
  value,
  onChange,
  unit,
  allowDecimal = false,
  disabled,
}) => {
  const toText = (number?: number) => (number === undefined ? '' : String(roundTo(number, allowDecimal ? 1 : 0)));
  const [text, setText] = useState(toText(value));

  const handleChange = (typed: string) => {
    const allowed = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
    if (!allowed.test(typed)) return;
    setText(typed);
    const number = parseFloat(typed);
    onChange(Number.isNaN(number) ? undefined : number);
  };

  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <div className="input-with-unit">
        <input
          type="text"
          inputMode={allowDecimal ? 'decimal' : 'numeric'}
          id={id}
          aria-describedby={`${id}-unit`}
          value={text}
          onChange={event => handleChange(event.target.value)}
          onBlur={() => setText(toText(value))}
          disabled={disabled}
        />
        <span id={`${id}-unit`}>{unit}</span>
      </div>
    </div>
  );
};

export default MeasurementInput;
