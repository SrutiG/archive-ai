import React, { useState } from 'react';

const INCHES_PER_FOOT = 12;

interface FeetAndInchesInputProps {
  label: string;
  /** In inches. */
  value?: number;
  /** Not called for inches without feet, so that a height being retyped is not lost. */
  onChange: (inches: number | undefined) => void;
}

function toText(value: number | undefined): { feet: string; inches: string } {
  if (value === undefined) return { feet: '', inches: '' };
  const total = Math.round(value);
  return { feet: String(Math.floor(total / INCHES_PER_FOOT)), inches: String(total % INCHES_PER_FOOT) };
}

/** Undefined until there are feet, because a few inches alone are not a height. "66 in" is one. */
function toInches({ feet, inches }: { feet: string; inches: string }): number | undefined {
  const isHeight = feet !== '' || Number(inches) >= INCHES_PER_FOOT;
  return isHeight ? Number(feet) * INCHES_PER_FOOT + Number(inches) : undefined;
}

const FeetAndInchesInput: React.FC<FeetAndInchesInputProps> = ({ label, value, onChange }) => {
  const [text, setText] = useState(() => toText(value));

  const change = (part: 'feet' | 'inches', typed: string) => {
    if (!/^\d*$/.test(typed)) return;
    const next = { ...text, [part]: typed };
    setText(next);
    const height = toInches(next);
    const isEmpty = next.feet === '' && next.inches === '';
    if (height !== undefined || isEmpty) onChange(height);
  };

  // 5 ft 14 in becomes 6 ft 2 in
  const carryInches = () => {
    if (Number(text.inches) >= INCHES_PER_FOOT) setText(toText(toInches(text)));
  };

  return (
    <fieldset className="form-group">
      <legend className="ds-label">{label}</legend>
      <div className="input-with-unit">
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${label}, feet`}
          value={text.feet}
          onChange={event => change('feet', event.target.value)}
          maxLength={1}
        />
        <span aria-hidden="true">ft</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label={`${label}, inches`}
          value={text.inches}
          onChange={event => change('inches', event.target.value)}
          onBlur={carryInches}
          maxLength={2}
        />
        <span aria-hidden="true">in</span>
      </div>
    </fieldset>
  );
};

export default FeetAndInchesInput;
