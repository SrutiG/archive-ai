import React from 'react';
import { HAIR_KINDS } from '../utils/appearanceChoices';
import type { ProfileFieldsProps } from '../utils/profileFields';
import ChoiceChips from './ChoiceChips';

/** Hair texture, and then its type for people who know theirs. Saved as one answer, such as Wavy or Wavy 2C. */
const HairTextureField: React.FC<ProfileFieldsProps> = ({ profile: { hairTexture }, onChange }) => {
  const picked = HAIR_KINDS.find(({ kind }) => hairTexture?.startsWith(kind));

  return (
    <>
      <ChoiceChips
        name="hairTexture"
        label="Hair texture"
        choices={HAIR_KINDS.map(({ kind }) => ({ value: kind }))}
        value={picked?.kind}
        onChange={kind => onChange({ hairTexture: kind })}
        onClear={() => onChange({ hairTexture: undefined })}
      />
      {picked && picked.types.length > 0 && (
        <ChoiceChips
          name="hairType"
          label="Which type?"
          hint="Only if you know it."
          choices={picked.types.map(type => ({ value: `${picked.kind} ${type}`, label: type }))}
          value={hairTexture}
          onChange={typed => onChange({ hairTexture: typed })}
          onClear={hairTexture === picked.kind ? undefined : () => onChange({ hairTexture: picked.kind })}
        />
      )}
    </>
  );
};

export default HairTextureField;
