import React from 'react';

const SHORTEST_INCHES = 48;
const TALLEST_INCHES = 84;

const HEIGHTS = Array.from({ length: TALLEST_INCHES - SHORTEST_INCHES + 1 }, (_, index) => SHORTEST_INCHES + index);

const inFeet = (inches: number): string => `${Math.floor(inches / 12)} ft ${inches % 12} in`;

interface FeetAndInchesSelectProps {
  id: string;
  label: string;
  /** In inches. */
  value?: number;
  onChange: (inches: number | undefined) => void;
  disabled: boolean;
}

const FeetAndInchesSelect: React.FC<FeetAndInchesSelectProps> = ({ id, label, value, onChange, disabled }) => {
  const inches = value === undefined ? undefined : Math.round(value);
  const isListed = inches === undefined || HEIGHTS.includes(inches);
  const heights = isListed ? HEIGHTS : [...HEIGHTS, inches].sort((a, b) => a - b);

  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={inches ?? ''}
        onChange={event => onChange(event.target.value ? Number(event.target.value) : undefined)}
        disabled={disabled}
      >
        <option value="">Not set</option>
        {heights.map(height => (
          <option key={height} value={height}>{inFeet(height)}</option>
        ))}
      </select>
    </div>
  );
};

export default FeetAndInchesSelect;
