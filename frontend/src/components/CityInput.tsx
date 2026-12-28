import React, { useState } from 'react';
import { Message } from '../design-system';

interface CityInputProps {
  saved?: string;
  /** Throws an error whose message can be shown. */
  onSave: (city: string) => Promise<void>;
}

/** Saves when the user is done typing, because the server looks the city up and refuses half a name. */
const CityInput: React.FC<CityInputProps> = ({ saved = '', onSave }) => {
  const [city, setCity] = useState(saved);
  const [lastSent, setLastSent] = useState(saved);
  const [error, setError] = useState<string | null>(null);

  const saveCity = async () => {
    if (city === lastSent) return;
    setLastSent(city);
    setError(null);
    try {
      await onSave(city);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to save your city');
      // So that leaving the field again tries again
      setLastSent(lastSent);
    }
  };

  return (
    <div className="form-group">
      <label htmlFor="city">City</label>
      <input
        type="text"
        id="city"
        value={city}
        onChange={event => setCity(event.target.value)}
        onBlur={saveCity}
        onKeyDown={event => {
          if (event.key === 'Enter') saveCity();
        }}
        placeholder="Such as Portland, Maine"
        autoComplete="address-level2"
        maxLength={100}
        aria-describedby="city-hint"
      />
      {error && <Message tone="error" inline className="CityInput__error">{error}</Message>}
      <small id="city-hint">Only used to look up your weather, with Open-Meteo.com.</small>
    </div>
  );
};

export default CityInput;
