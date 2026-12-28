import React from 'react';
import { SectionHeader } from '../design-system';

interface CityInputProps {
  value?: string;
  onChange: (city: string) => void;
  disabled: boolean;
}

/** Its own section, because it is neither a measurement nor about looks. */
const CityInput: React.FC<CityInputProps> = ({ value = '', onChange, disabled }) => (
  <div className="form-section">
    <SectionHeader title="Location" />
    <div className="form-group">
      <label htmlFor="city">City</label>
      <input
        type="text"
        id="city"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder="Such as Portland, Maine"
        autoComplete="address-level2"
        maxLength={100}
        disabled={disabled}
        aria-describedby="city-hint"
      />
      <small id="city-hint">Only used to look up your weather, with Open-Meteo.com.</small>
    </div>
  </div>
);

export default CityInput;
