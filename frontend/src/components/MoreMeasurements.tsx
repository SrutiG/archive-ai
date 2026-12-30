import React from 'react';
import type { UserProfile } from '../App';
import MeasurementInput from './MeasurementInput';
import './MoreMeasurements.css';

const BODY_MEASUREMENTS = [
  { field: 'waist', label: 'Waist' },
  { field: 'chest', label: 'Chest' },
  { field: 'hips', label: 'Hips' },
  { field: 'inseam', label: 'Inseam' },
] as const;

interface MoreMeasurementsProps {
  profile: UserProfile;
  onChange: (changes: Partial<UserProfile>) => void;
  unit: string;
}

/** Every measurement except height and weight. Few people fill them in, so they are closed until asked for. */
const MoreMeasurements: React.FC<MoreMeasurementsProps> = ({ profile, onChange, unit }) => (
  <details className="MoreMeasurements">
    <summary className="ds-label">
      <span>
        More measurements <small>Waist, chest, hips, inseam and shoe size</small>
      </span>
    </summary>
    <small>
      With your height, chest, waist and hips, Visualize draws the mannequin with your proportions. For that, everything
      here except shoe size is sent to OpenAI.
    </small>
    <div className="profile-grid">
      {BODY_MEASUREMENTS.map(({ field, label }) => (
        <MeasurementInput
          // Starts the text again from the converted number when the units change
          key={`${field}-${unit}`}
          id={field}
          label={label}
          value={profile[field]}
          onChange={value => onChange({ [field]: value })}
          unit={unit}
          allowDecimal
        />
      ))}
      <div className="form-group">
        <label htmlFor="shoeSize">Shoe Size</label>
        <input
          type="text"
          id="shoeSize"
          value={profile.shoeSize ?? ''}
          onChange={event => onChange({ shoeSize: event.target.value })}
          placeholder="7 or 42 EU"
        />
      </div>
    </div>
  </details>
);

export default MoreMeasurements;
