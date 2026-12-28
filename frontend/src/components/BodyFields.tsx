import React from 'react';
import type { ProfileFieldsProps } from '../utils/profileFields';
import { inUnits, measurementsOf, unitSystemOf } from '../utils/profileUnits';
import BodyShapeQuestion from './BodyShapeQuestion';
import ChoiceChips from './ChoiceChips';
import FeetAndInchesInput from './FeetAndInchesInput';
import MeasurementInput from './MeasurementInput';
import MoreMeasurements from './MoreMeasurements';

const US_UNITS = 'Feet, inches and pounds';
const METRIC_UNITS = 'Centimeters and kilograms';

const BodyFields: React.FC<ProfileFieldsProps> = ({ profile, onChange }) => {
  const isMetric = unitSystemOf(profile) === 'metric';

  return (
    <div className="profile-grid">
      <ChoiceChips
        name="units"
        label="Units"
        choices={[{ value: US_UNITS }, { value: METRIC_UNITS }]}
        value={isMetric ? METRIC_UNITS : US_UNITS}
        onChange={choice => onChange(measurementsOf(inUnits(profile, choice === METRIC_UNITS ? 'metric' : 'us')))}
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
