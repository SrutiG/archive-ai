import { useState } from 'react';

interface MeasurementInputProps<Unit extends string> {
  id: string;
  label: string;
  value?: number;
  onChange: (value: number | undefined) => void;
  units: readonly [Unit, Unit];
  /** The first unit is used when none was chosen. */
  unit?: Unit;
  onUnitChange: (unit: Unit) => void;
  placeholder: string;
  disabled: boolean;
}

const toText = (value?: number): string => (value === undefined ? '' : String(value));

/** A number with a unit. Keeps the text as typed, because "28." on the way to "28.5" is not the number yet. */
const MeasurementInput = <Unit extends string>({
  id,
  label,
  value,
  onChange,
  units,
  unit = units[0],
  onUnitChange,
  placeholder,
  disabled,
}: MeasurementInputProps<Unit>) => {
  const [text, setText] = useState(toText(value));

  const handleChange = (typed: string) => {
    if (!/^\d*\.?\d*$/.test(typed)) return;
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
          inputMode="decimal"
          id={id}
          value={text}
          onChange={event => handleChange(event.target.value)}
          onBlur={() => setText(toText(value))}
          placeholder={placeholder}
          disabled={disabled}
        />
        <select
          aria-label={`${label} unit`}
          value={unit}
          onChange={event => onUnitChange(event.target.value as Unit)}
          disabled={disabled}
        >
          {units.map(option => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default MeasurementInput;
