import React, { useState } from 'react';
import type { UserProfile } from '../App';
import { SectionHeader } from '../design-system';
import ChoiceChips from './ChoiceChips';
import FeetAndInchesSelect from './FeetAndInchesSelect';
import MeasurementInput from './MeasurementInput';
import SaveFooter from './SaveFooter';
import { useSaveState } from '../hooks/useSaveState';
import { APPEARANCE_DETAILS, withoutTypedAppearance } from '../utils/appearanceChoices';
import { inUnits, roundMeasurements, unitSystemOf } from '../utils/profileUnits';

const BODY_MEASUREMENTS = [
  { field: 'waist', label: 'Waist' },
  { field: 'chest', label: 'Chest' },
  { field: 'hips', label: 'Hips' },
  { field: 'inseam', label: 'Inseam' },
] as const;

const US_UNITS = 'Feet, inches and pounds';
const METRIC_UNITS = 'Centimeters and kilograms';

interface ProfileFormProps {
  saved: UserProfile;
  /** Throws an error whose message can be shown. */
  onSave: (profile: Partial<UserProfile>) => Promise<void>;
}

/** Only what this form shows. The style has its own form, and may have been saved since this one was opened. */
function bodyFields(profile: UserProfile): Partial<UserProfile> {
  const { height, weight, heightUnit, weightUnit, measurementsUnit, waist, chest, hips, inseam, shoeSize } = profile;
  const { hairColor, hairTexture, skinColor, skinUndertone } = profile;
  return {
    height, weight, heightUnit, weightUnit, measurementsUnit, waist, chest, hips, inseam, shoeSize,
    hairColor, hairTexture, skinColor, skinUndertone,
  };
}

/** Measurements and appearance. */
const ProfileForm: React.FC<ProfileFormProps> = ({ saved, onSave }) => {
  const [profile, setProfile] = useState(() => inUnits(withoutTypedAppearance(saved), unitSystemOf(saved)));
  const saving = useSaveState(() => onSave(bodyFields(roundMeasurements(profile))));
  const { isSaving } = saving;
  const isMetric = unitSystemOf(profile) === 'metric';

  const change = (changes: Partial<UserProfile>) => {
    setProfile(current => ({ ...current, ...changes }));
    saving.markChanged();
  };

  return (
    <form onSubmit={saving.submit} className="profile-form">
      <div className="form-section">
        <SectionHeader title="Measurements" />
        <div className="profile-grid">
          <ChoiceChips
            name="units"
            label="Units"
            choices={[{ value: US_UNITS }, { value: METRIC_UNITS }]}
            value={isMetric ? METRIC_UNITS : US_UNITS}
            onChange={choice => change(inUnits(profile, choice === METRIC_UNITS ? 'metric' : 'us'))}
            disabled={isSaving}
          />
          {isMetric ? (
            <MeasurementInput
              id="height"
              label="Height"
              value={profile.height}
              onChange={height => change({ height })}
              unit="cm"
              disabled={isSaving}
            />
          ) : (
            <FeetAndInchesSelect
              id="height"
              label="Height"
              value={profile.height}
              onChange={height => change({ height })}
              disabled={isSaving}
            />
          )}
          {/* The key starts the text again from the converted number when the units change */}
          <MeasurementInput
            key={`weight-${profile.weightUnit}`}
            id="weight"
            label="Weight"
            value={profile.weight}
            onChange={weight => change({ weight })}
            unit={isMetric ? 'kg' : 'lb'}
            disabled={isSaving}
          />
          {BODY_MEASUREMENTS.map(({ field, label }) => (
            <MeasurementInput
              key={`${field}-${profile.measurementsUnit}`}
              id={field}
              label={label}
              value={profile[field]}
              onChange={value => change({ [field]: value })}
              unit={isMetric ? 'cm' : 'in'}
              allowDecimal
              disabled={isSaving}
            />
          ))}
          <div className="form-group">
            <label htmlFor="shoeSize">Shoe Size</label>
            <input
              type="text"
              id="shoeSize"
              value={profile.shoeSize ?? ''}
              onChange={event => change({ shoeSize: event.target.value })}
              placeholder="7 or 42 EU"
              disabled={isSaving}
            />
          </div>
        </div>
      </div>

      <div className="form-section">
        <SectionHeader title="Appearance (Optional)" />
        <div className="profile-grid">
          {APPEARANCE_DETAILS.map(({ field, label, choices, hint }) => (
            <ChoiceChips
              key={field}
              name={field}
              label={label}
              choices={choices}
              value={profile[field]}
              onChange={value => change({ [field]: value })}
              onClear={() => change({ [field]: undefined })}
              hint={hint}
              disabled={isSaving}
            />
          ))}
        </div>
      </div>

      <SaveFooter saving={saving} buttonLabel="Save Profile" savedMessage="Profile updated successfully!" />
    </form>
  );
};

export default ProfileForm;
