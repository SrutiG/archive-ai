import React from 'react';
import { useTemperatureUnit } from '../hooks/useTemperatureUnit';
import type { OutfitPlan } from '../utils/outfitPlan';
import { convertDegrees, temperatureChoices, type TemperatureUnit } from '../utils/temperature';
import ChoiceChips from './ChoiceChips';

interface TemperatureSelectProps {
  plan: OutfitPlan;
  onChange: (changes: Partial<OutfitPlan>) => void;
  disabled: boolean;
}

const TemperatureSelect: React.FC<TemperatureSelectProps> = ({ plan, onChange, disabled }) => {
  const profileUnit = useTemperatureUnit();
  const { degrees, temperatureUnit: unit = profileUnit } = plan;

  const changeUnit = (next: TemperatureUnit) =>
    onChange({
      temperatureUnit: next,
      degrees: degrees === undefined ? undefined : convertDegrees(degrees, unit, next),
    });

  return (
    <div className="OutfitRequestForm__temperature">
      <div className="form-group">
        <label htmlFor="temperature">Temperature</label>
        <select
          id="temperature"
          value={degrees ?? ''}
          onChange={({ target }) =>
            onChange({ temperatureUnit: unit, degrees: target.value === '' ? undefined : Number(target.value) })
          }
          disabled={disabled}
        >
          <option value="">Any temperature</option>
          {temperatureChoices(unit).map(choice => (
            <option key={choice.degrees} value={choice.degrees}>
              {choice.label}
            </option>
          ))}
        </select>
      </div>
      <ChoiceChips
        name="temperatureUnit"
        label="Unit"
        choices={[{ value: '°F' }, { value: '°C' }]}
        value={unit}
        onChange={choice => changeUnit(choice === '°C' ? '°C' : '°F')}
        isJoined
        disabled={disabled}
      />
    </div>
  );
};

export default TemperatureSelect;
