import React, { useState } from 'react';
import type { UserProfile } from '../App';
import { Button, SectionHeader } from '../design-system';
import BrandAutocomplete from './BrandAutocomplete';
import ChoiceChips from './ChoiceChips';
import FeetAndInchesSelect from './FeetAndInchesSelect';
import MeasurementInput from './MeasurementInput';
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

type SaveState = 'editing' | 'saving' | 'saved';

interface ProfileFormProps {
  saved: UserProfile;
  /** Throws an error whose message can be shown. */
  onSave: (profile: UserProfile) => Promise<void>;
}

const ProfileForm: React.FC<ProfileFormProps> = ({ saved, onSave }) => {
  const [profile, setProfile] = useState(() => inUnits(withoutTypedAppearance(saved), unitSystemOf(saved)));
  const [saveState, setSaveState] = useState<SaveState>('editing');
  const [error, setError] = useState<string | null>(null);
  const isSaving = saveState === 'saving';
  const isMetric = unitSystemOf(profile) === 'metric';

  const change = (changes: Partial<UserProfile>) => {
    setProfile(current => ({ ...current, ...changes }));
    setSaveState('editing');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveState('saving');
    setError(null);
    try {
      await onSave(roundMeasurements(profile));
      setSaveState('saved');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to update profile');
      setSaveState('editing');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="profile-form">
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
        <SectionHeader title="Style Preferences" />
        <div className="form-group">
          <label htmlFor="brands">Favorite Brands</label>
          <BrandAutocomplete
            id="brands"
            selectedBrands={profile.brands ?? []}
            onBrandsChange={brands => change({ brands })}
            disabled={isSaving}
          />
          <small>Add brands you love</small>
        </div>

        <div className="form-group">
          <label htmlFor="stylePreferences">Personal Style Description</label>
          <textarea
            id="stylePreferences"
            value={profile.stylePreferences ?? ''}
            onChange={event => change({ stylePreferences: event.target.value })}
            placeholder="Describe your personal style (e.g., 'Minimalist, monochrome, oversized fits, avant-garde pieces. Prefer structured silhouettes and architectural details.')"
            rows={5}
            disabled={isSaving}
            className="style-preferences-textarea"
          />
          <small>This helps the AI generate outfits that match your personal style preferences</small>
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

      {error && <div className="error-message">{error}</div>}
      {saveState === 'saved' && <div className="success-message" role="status">Profile updated successfully!</div>}

      <Button type="submit" variant="primary" size="large" disabled={isSaving} className="save-btn">
        {isSaving ? 'Saving...' : 'Save Profile'}
      </Button>
    </form>
  );
};

export default ProfileForm;
