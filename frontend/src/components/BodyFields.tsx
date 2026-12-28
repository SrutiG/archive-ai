import React from 'react';
import type { ProfileFieldsProps } from '../utils/profileFields';
import { inUnits, measurementsOf, unitSystemOf } from '../utils/profileUnits';
import BodyShapeQuestion from './BodyShapeQuestion';
import ChoiceChips from './ChoiceChips';
import FeetAndInchesInput from './FeetAndInchesInput';
import MeasurementInput from './MeasurementInput';
import MoreMeasurements from './MoreMeasurements';

const UNIT_CHOICES = [
  { value: 'us', label: 'Feet and pounds' },
  { value: 'metric', label: 'Centimeters and kilos' },
];

const BodyFields: React.FC<ProfileFieldsProps> = ({ profile, onChange }) => {
  const isMetric = unitSystemOf(profile) === 'metric';

  return (
    <div className="profile-grid">
      <ChoiceChips
        name="units"
        label="Units"
        choices={UNIT_CHOICES}
        value={isMetric ? 'metric' : 'us'}
        onChange={units => onChange(measurementsOf(inUnits(profile, units === 'metric' ? 'metric' : 'us')))}
        isJoined
      />
      <div className="height-and-weight">
        {isMetric ? (
          <MeasurementInput
            id="height"
            label="Height"
            value={profile.height}
            onChange={height => onChange({ height })}
            unit="cm"
          />
        ) : (
          <FeetAndInchesInput label="Height" value={profile.height} onChange={height => onChange({ height })} />
        )}
        {/* The key starts the text again from the converted number when the units change */}
        <MeasurementInput
          key={`weight-${profile.weightUnit}`}
          id="weight"
          label="Weight"
          value={profile.weight}
          onChange={weight => onChange({ weight })}
          unit={isMetric ? 'kg' : 'lb'}
        />
      </div>
      <BodyShapeQuestion value={profile.bodyShape} onChange={bodyShape => onChange({ bodyShape })} />
      <MoreMeasurements profile={profile} onChange={onChange} unit={isMetric ? 'cm' : 'in'} />
    </div>
  );
};

export default BodyFields;
