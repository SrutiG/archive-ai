import React from 'react';
import { BOLDNESS_CHOICES } from '../utils/outfitPlan';
import type { ProfileFieldsProps } from '../utils/profileFields';
import { FAVORITE_COLORS, MAX_STYLES, SHOP_SECTIONS, STYLES } from '../utils/styleChoices';
import BrandAutocomplete from './BrandAutocomplete';
import ChoiceChips from './ChoiceChips';
import MultiChoiceChips from './MultiChoiceChips';
import ScaleField from './ScaleField';

/** Surprise is for one request, not for how someone usually dresses. */
const USUAL_BOLDNESS_CHOICES = BOLDNESS_CHOICES.map(({ value }) => ({ value })).filter(({ value }) => value !== 'Surprise');

/** The server refuses longer text. */
const MAX_TEXT_LENGTH = 2000;

/** What the user likes the look of. */
const StyleFields: React.FC<ProfileFieldsProps> = ({ profile, onChange }) => (
  <div className="profile-grid">
    <ChoiceChips
      name="usualBoldness"
      label="How bold do you usually dress?"
      hint="Safe is easy and familiar. Balanced adds one unexpected piece. Bold means unusual pairings and statement pieces."
      choices={USUAL_BOLDNESS_CHOICES}
      value={profile.usualBoldness}
      onChange={usualBoldness => onChange({ usualBoldness })}
      onClear={() => onChange({ usualBoldness: undefined })}
    />
    <ScaleField
      field="shopSection"
      label="Which clothes do you shop for?"
      hint="Shop search looks here. You can leave it empty."
      choices={SHOP_SECTIONS}
      profile={profile}
      onChange={onChange}
    />
    <MultiChoiceChips
      label="Styles you like"
      hint={`Pick up to ${MAX_STYLES}.`}
      choices={STYLES}
      values={profile.favoriteStyles ?? []}
      onChange={favoriteStyles => onChange({ favoriteStyles })}
      max={MAX_STYLES}
    />
    <MultiChoiceChips
      label="What colors do you like to wear?"
      hint="Pick any: one color, a few, or a whole family."
      choices={FAVORITE_COLORS}
      values={profile.favoriteColors ?? []}
      onChange={favoriteColors => onChange({ favoriteColors })}
      otherPlaceholder="Such as rust, or navy with brown"
    />
    <div className="form-group">
      <label htmlFor="brands">Favorite brands</label>
      <BrandAutocomplete
        id="brands"
        selectedBrands={profile.brands ?? []}
        onBrandsChange={brands => onChange({ brands })}
      />
    </div>
    <div className="form-group">
      <label htmlFor="stylePreferences">In your own words</label>
      <textarea
        id="stylePreferences"
        value={profile.stylePreferences ?? ''}
        onChange={event => onChange({ stylePreferences: event.target.value })}
        placeholder="Anything the choices above miss"
        rows={4}
        maxLength={MAX_TEXT_LENGTH}
        className="style-preferences-textarea"
      />
    </div>
  </div>
);

export default StyleFields;
