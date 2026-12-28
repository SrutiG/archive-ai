import React from 'react';
import type { UserProfile } from '../App';
import ChoiceChips from './ChoiceChips';

interface ScaleFieldProps {
  field: 'usualBoldness' | 'shopSection' | 'preferredFit' | 'bodyTemperature';
  label: string;
  hint?: string;
  choices: React.ComponentProps<typeof ChoiceChips>['choices'];
  profile: UserProfile;
  onChange: (changes: Partial<UserProfile>) => void;
}

/** A profile question with a few answers, to pick one from. */
const ScaleField: React.FC<ScaleFieldProps> = ({ field, label, hint, choices, profile, onChange }) => (
  <ChoiceChips
    name={field}
    label={label}
    hint={hint}
    choices={choices}
    value={profile[field]}
    onChange={value => onChange({ [field]: value })}
    onClear={() => onChange({ [field]: undefined })}
    isJoined
  />
);

export default ScaleField;
