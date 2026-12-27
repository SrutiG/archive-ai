import React, { useState } from 'react';
import type { UserProfile } from '../App';
import { SectionHeader } from '../design-system';
import { useSaveState } from '../hooks/useSaveState';
import { BOLDNESS_CHOICES } from '../utils/outfitPlan';
import { BODY_TEMPERATURES, COMFORT_NEEDS, FAVORITE_COLORS, FITS, MAX_STYLES, STYLES } from '../utils/styleChoices';
import BrandAutocomplete from './BrandAutocomplete';
import ChoiceChips from './ChoiceChips';
import MultiChoiceChips from './MultiChoiceChips';
import SaveFooter from './SaveFooter';

/** Surprise is for one request, not for how someone usually dresses. */
const USUAL_BOLDNESS_CHOICES = BOLDNESS_CHOICES.filter(({ value }) => value !== 'Surprise');

interface StyleFormProps {
  saved: UserProfile;
  /** Throws an error whose message can be shown. */
  onSave: (style: Partial<UserProfile>) => Promise<void>;
}

/** What the user likes to wear. It is saved apart from the rest of the profile, so it sends only its own fields. */
const StyleForm: React.FC<StyleFormProps> = ({ saved, onSave }) => {
  const [style, setStyle] = useState<Partial<UserProfile>>(() => ({
    usualBoldness: saved.usualBoldness,
    favoriteStyles: saved.favoriteStyles,
    preferredFit: saved.preferredFit,
    favoriteColors: saved.favoriteColors,
    comfortNeeds: saved.comfortNeeds,
    bodyTemperature: saved.bodyTemperature,
    brands: saved.brands,
    stylePreferences: saved.stylePreferences,
  }));
  const saving = useSaveState(() => onSave(style));
  const { isSaving } = saving;

  const change = (changes: Partial<UserProfile>) => {
    setStyle(current => ({ ...current, ...changes }));
    saving.markChanged();
  };

  return (
    <form onSubmit={saving.submit} className="profile-form" aria-label="Style">
      <SectionHeader title="Style" />
      <div className="profile-grid">
        <StylePicks style={style} change={change} isSaving={isSaving} />
        <div className="form-group">
          <label htmlFor="brands">Favorite brands</label>
          <BrandAutocomplete
            id="brands"
            selectedBrands={style.brands ?? []}
            onBrandsChange={brands => change({ brands })}
            disabled={isSaving}
          />
        </div>
        <div className="form-group">
          <label htmlFor="stylePreferences">In your own words</label>
          <textarea
            id="stylePreferences"
            value={style.stylePreferences ?? ''}
            onChange={event => change({ stylePreferences: event.target.value })}
            placeholder="Anything the choices above miss"
            rows={4}
            disabled={isSaving}
            className="style-preferences-textarea"
          />
        </div>
      </div>
      <SaveFooter saving={saving} buttonLabel="Save style" savedMessage="Your style is saved." />
    </form>
  );
};

interface StylePicksProps {
  style: Partial<UserProfile>;
  change: (changes: Partial<UserProfile>) => void;
  isSaving: boolean;
}

const StylePicks: React.FC<StylePicksProps> = props => {
  const { style, change, isSaving } = props;
  return (
    <>
      <ScaleField
        field="usualBoldness"
        label="How bold do you usually dress?"
        hint="The outfit form starts here. You can change it each time."
        choices={USUAL_BOLDNESS_CHOICES}
        {...props}
      />
      <MultiChoiceChips
        label="Styles you like"
        hint={`Pick up to ${MAX_STYLES}.`}
        choices={STYLES}
        values={style.favoriteStyles ?? []}
        onChange={favoriteStyles => change({ favoriteStyles })}
        max={MAX_STYLES}
        disabled={isSaving}
      />
      <ScaleField
        field="preferredFit"
        label="How do you like clothes to fit?"
        choices={FITS}
        {...props}
      />
      <MultiChoiceChips
        label="What colors do you like to wear?"
        hint="Pick any: one color, a few, or a whole family."
        choices={FAVORITE_COLORS}
        values={style.favoriteColors ?? []}
        onChange={favoriteColors => change({ favoriteColors })}
        otherPlaceholder="Such as rust, or navy with brown"
        disabled={isSaving}
      />
      <MultiChoiceChips
        label="What makes clothes comfortable for you?"
        hint="Pick any. Outfits will lean this way."
        choices={COMFORT_NEEDS}
        values={style.comfortNeeds ?? []}
        onChange={comfortNeeds => change({ comfortNeeds })}
        otherPlaceholder="What else makes clothes comfortable?"
        disabled={isSaving}
      />
      <ScaleField
        field="bodyTemperature"
        label="Do you run hot or cold?"
        hint="Shifts how warm your outfits are at any temperature."
        choices={BODY_TEMPERATURES}
        {...props}
      />
    </>
  );
};

interface ScaleFieldProps extends StylePicksProps {
  field: 'usualBoldness' | 'preferredFit' | 'bodyTemperature';
  label: string;
  hint?: string;
  choices: React.ComponentProps<typeof ChoiceChips>['choices'];
}

const ScaleField: React.FC<ScaleFieldProps> = ({ field, label, hint, choices, style, change, isSaving }) => (
  <ChoiceChips
    name={field}
    label={label}
    hint={hint}
    choices={choices}
    value={style[field]}
    onChange={value => change({ [field]: value })}
    onClear={() => change({ [field]: undefined })}
    isJoined
    disabled={isSaving}
  />
);

export default StyleForm;
