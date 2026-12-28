import React from 'react';
import type { ProfileFieldsProps } from '../utils/profileFields';
import { BODY_TEMPERATURES, FITS } from '../utils/styleChoices';
import CityInput from './CityInput';
import ComfortNeedsField from './ComfortNeedsField';
import ScaleField from './ScaleField';

interface ComfortFieldsProps extends ProfileFieldsProps {
  /** Throws an error whose message can be shown. */
  onSaveCity: (city: string) => Promise<void>;
}

/** What feels good to wear, and how warm it should be. */
const ComfortFields: React.FC<ComfortFieldsProps> = ({ profile, onChange, onSaveCity }) => (
  <div className="profile-grid">
    <ScaleField
      field="preferredFit"
      label="How do you like clothes to fit?"
      choices={FITS}
      profile={profile}
      onChange={onChange}
    />
    <ComfortNeedsField needs={profile.comfortNeeds ?? []} onChange={comfortNeeds => onChange({ comfortNeeds })} />
    <ScaleField
      field="bodyTemperature"
      label="Do you run hot or cold?"
      hint="Shifts how warm your outfits are at any temperature."
      choices={BODY_TEMPERATURES}
      profile={profile}
      onChange={onChange}
    />
    <CityInput saved={profile.city} onSave={onSaveCity} />
  </div>
);

export default ComfortFields;
