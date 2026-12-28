import React from 'react';
import { APPEARANCE_DETAILS } from '../utils/appearanceChoices';
import type { ProfileFieldsProps } from '../utils/profileFields';
import ChoiceChips from './ChoiceChips';
import HairTextureField from './HairTextureField';

/** The Attributes tab. The code says appearance, because attributes are details of clothes here. */
const AppearanceFields: React.FC<ProfileFieldsProps> = ({ profile, onChange }) => (
  <div className="profile-grid">
    {APPEARANCE_DETAILS.map(({ field, label, choices, hint }) => (
      <ChoiceChips
        key={field}
        name={field}
        label={label}
        choices={choices}
        value={profile[field]}
        onChange={value => onChange({ [field]: value })}
        onClear={() => onChange({ [field]: undefined })}
        hint={hint}
      />
    ))}
    <HairTextureField profile={profile} onChange={onChange} />
  </div>
);

export default AppearanceFields;
