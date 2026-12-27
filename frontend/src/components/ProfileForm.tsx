import React, { useState } from 'react';
import type { UserProfile } from '../App';
import { Button, SectionHeader } from '../design-system';
import BrandAutocomplete from './BrandAutocomplete';
import MeasurementInput from './MeasurementInput';

const LENGTH_UNITS = ['inches', 'cm'] as const;
const WEIGHT_UNITS = ['lbs', 'kg'] as const;

const BODY_MEASUREMENTS = [
  { field: 'waist', label: 'Waist', placeholder: '28' },
  { field: 'chest', label: 'Chest', placeholder: '36' },
  { field: 'hips', label: 'Hips', placeholder: '36' },
  { field: 'inseam', label: 'Inseam', placeholder: '29' },
] as const;

const APPEARANCE_DETAILS = [
  {
    field: 'hairColor',
    label: 'Hair Color (Optional)',
    placeholder: 'e.g., Black, Brown, Blonde, Red',
    reason: 'Helps suggest colors that complement your hair',
  },
  {
    field: 'hairTexture',
    label: 'Hair Texture (Optional)',
    placeholder: 'e.g., Straight, Wavy, Curly, Coily',
    reason: 'Helps with styling suggestions for your hair',
  },
  {
    field: 'skinColor',
    label: 'Skin Color (Optional)',
    placeholder: 'e.g., Fair, Light, Medium, Tan, Deep',
    reason: 'Helps suggest colors that complement your skin tone',
  },
] as const;

type SaveState = 'editing' | 'saving' | 'saved';

interface ProfileFormProps {
  saved: UserProfile;
  /** Throws an error whose message can be shown. */
  onSave: (profile: UserProfile) => Promise<void>;
}

const ProfileForm: React.FC<ProfileFormProps> = ({ saved, onSave }) => {
  const [profile, setProfile] = useState(saved);
  const [saveState, setSaveState] = useState<SaveState>('editing');
  const [error, setError] = useState<string | null>(null);
  const isSaving = saveState === 'saving';

  const change = (changes: Partial<UserProfile>) => {
    setProfile(current => ({ ...current, ...changes }));
    setSaveState('editing');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveState('saving');
    setError(null);
    try {
      await onSave(profile);
      setSaveState('saved');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to update profile');
      setSaveState('editing');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="profile-form">
      <div className="form-section">
        <SectionHeader title="Basic Measurements" />
        <div className="profile-grid">
          <MeasurementInput
            id="height"
            label="Height"
            value={profile.height}
            onChange={height => change({ height })}
            units={LENGTH_UNITS}
            unit={profile.heightUnit}
            onUnitChange={heightUnit => change({ heightUnit })}
            placeholder="68"
            disabled={isSaving}
          />
          <MeasurementInput
            id="weight"
            label="Weight"
            value={profile.weight}
            onChange={weight => change({ weight })}
            units={WEIGHT_UNITS}
            unit={profile.weightUnit}
            onUnitChange={weightUnit => change({ weightUnit })}
            placeholder="150"
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="form-section">
        <SectionHeader title="Body Measurements" />
        <div className="profile-grid">
          {BODY_MEASUREMENTS.map(({ field, label, placeholder }) => (
            <MeasurementInput
              key={field}
              id={field}
              label={label}
              value={profile[field]}
              onChange={value => change({ [field]: value })}
              units={LENGTH_UNITS}
              unit={profile.measurementsUnit}
              onUnitChange={measurementsUnit => change({ measurementsUnit })}
              placeholder={placeholder}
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
            selectedBrands={profile.brands ?? []}
            onBrandsChange={brands => change({ brands })}
            disabled={isSaving}
          />
          <small>Add brands you love to help generate outfit suggestions that match your style</small>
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
        <SectionHeader title="Appearance Details (Optional)" />
        <p className="section-description">
          These optional fields help the AI generate outfit combinations with colors and styles that complement your appearance
        </p>
        <div className="profile-grid">
          {APPEARANCE_DETAILS.map(({ field, label, placeholder, reason }) => (
            <div key={field} className="form-group">
              <label htmlFor={field}>{label}</label>
              <input
                type="text"
                id={field}
                value={profile[field] ?? ''}
                onChange={event => change({ [field]: event.target.value })}
                placeholder={placeholder}
                disabled={isSaving}
              />
              <small>{reason}</small>
            </div>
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
