import React from 'react';
import type { ProfileFieldsProps } from '../utils/profileFields';
import { BODY_TEMPERATURES, COMFORT_NEEDS, FITS } from '../utils/styleChoices';
import CityInput from './CityInput';
import MultiChoiceChips from './MultiChoiceChips';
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
    <MultiChoiceChips
      label="What makes clothes comfortable for you?"
      hint="Pick any. Outfits will lean this way."
      choices={COMFORT_NEEDS}
      values={profile.comfortNeeds ?? []}
      onChange={comfortNeeds => onChange({ comfortNeeds })}
      otherPlaceholder="What else makes clothes comfortable?"
    />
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
