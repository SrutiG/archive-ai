import React, { useState } from 'react';
import { getMaterialOptions } from '../constants/materials';
import { getSilhouetteOptions } from '../constants/silhouettes';
import {
  BRAND_OPTIONS,
  COLOR_OPTIONS,
  FIT_OPTIONS,
  FORMALITY_OPTIONS,
  LAYERING_OPTIONS,
  OCCASION_OPTIONS,
  PATTERN_OPTIONS,
  SEASON_OPTIONS,
  SHEERNESS_OPTIONS,
  STYLE_TAG_OPTIONS,
  WARMTH_OPTIONS,
} from '../constants/wardrobeAttributes';
import { getVisibleAttributes } from '../constants/wardrobeAttributeVisibility';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ItemFormValues } from '../utils/itemForm';
import { MultiSelectAutocomplete, SingleSelectAutocomplete, type AutocompleteOption } from './AttributeAutocomplete';

type ListField = 'colors' | 'fabrics' | 'silhouettes' | 'formalities' | 'styleTags' | 'seasons' | 'occasions';
type ChoiceField = 'pattern' | 'fit' | 'warmth' | 'sheerness' | 'layering' | 'brand';

type AttributeField = { label: string; options: AutocompleteOption[] } & (
  | { name: ListField; isList: true }
  | { name: ChoiceField; isList: false; placeholder?: string }
);

const MAX_SUMMARY_PARTS = 3;

const getFields = ({ category, subCategory, silhouettes }: ItemFormValues): AttributeField[] => [
  { name: 'colors', label: 'Colors', options: COLOR_OPTIONS, isList: true },
  { name: 'fabrics', label: 'Materials', options: getMaterialOptions({ category, subCategory }), isList: true },
  { name: 'pattern', label: 'Pattern', options: PATTERN_OPTIONS, isList: false },
  {
    name: 'silhouettes',
    label: category === 'Shoes' ? 'Heel and height' : 'Silhouettes',
    options: getSilhouetteOptions(category, subCategory, silhouettes),
    isList: true,
  },
  { name: 'fit', label: 'Fit', options: FIT_OPTIONS, isList: false },
  { name: 'warmth', label: 'Warmth', options: WARMTH_OPTIONS, isList: false },
  { name: 'sheerness', label: 'Sheerness', options: SHEERNESS_OPTIONS, isList: false },
  { name: 'layering', label: 'Layering', options: LAYERING_OPTIONS, isList: false },
  { name: 'formalities', label: 'Formalities', options: FORMALITY_OPTIONS, isList: true },
  { name: 'styleTags', label: 'Style Tags', options: STYLE_TAG_OPTIONS, isList: true },
  { name: 'seasons', label: 'Seasons', options: SEASON_OPTIONS, isList: true },
  { name: 'occasions', label: 'Occasions', options: OCCASION_OPTIONS, isList: true },
  { name: 'brand', label: 'Brand', options: BRAND_OPTIONS, isList: false, placeholder: 'Search brands…' },
];

const labelOf = ({ options }: AttributeField, value: string) =>
  options.find(option => option.value === value)?.label ?? value;

function summarizeField(field: AttributeField, values: ItemFormValues): string | null {
  if (field.isList) {
    const labels = values[field.name].map(value => labelOf(field, value));
    return labels.length > 0 ? `${field.label}: ${labels.join(' and ')}` : null;
  }
  const value = values[field.name];
  if (!value) return null;
  return `${field.label}: ${labelOf(field, value)}`;
}

/** One line about what is filled in, to read while the fields are hidden. */
function summarize(fields: AttributeField[], values: ItemFormValues): string {
  const parts = fields.map(field => summarizeField(field, values)).filter(part => part !== null);
  if (values.careNotes.trim()) {
    parts.push('Care notes added');
  }
  if (parts.length === 0) {
    return 'Optional: add colors, materials, seasons, fit, care notes, and more.';
  }
  const shown = parts.slice(0, MAX_SUMMARY_PARTS).join(', ');
  return parts.length > MAX_SUMMARY_PARTS ? `${shown}, …` : shown;
}

interface WardrobeAttributeFieldsProps {
  values: ItemFormValues;
  onChange: ChangeItem;
}

const WardrobeAttributeFields: React.FC<WardrobeAttributeFieldsProps> = ({ values, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const visible = getVisibleAttributes(values);
  const fields = getFields(values).filter(field => visible.includes(field.name));

  return (
    <div className="attribute-wrapper">
      <div className="attribute-toggle-row">
        <button
          type="button"
          className="attribute-toggle-link"
          aria-expanded={isOpen}
          onClick={() => setIsOpen(open => !open)}
        >
          <span>{isOpen ? 'Hide details' : 'More details'}</span>
          <span className={`attribute-arrow ${isOpen ? 'open' : ''}`} aria-hidden="true">
            ▾
          </span>
        </button>
        <span className="attribute-toggle-summary">{summarize(fields, values)}</span>
      </div>

      {isOpen && (
        <div className="attribute-section">
          <p className="attribute-intro">
            The more we know about a piece, the better your outfits fit. Fill in what you know.
          </p>

          <div className="attribute-groups">
            {fields.map(field =>
              field.isList ? (
                <MultiSelectAutocomplete
                  key={field.name}
                  label={field.label}
                  options={field.options}
                  values={values[field.name]}
                  onChange={selected => onChange({ [field.name]: selected })}
                />
              ) : (
                <SingleSelectAutocomplete
                  key={field.name}
                  label={field.label}
                  options={field.options}
                  value={values[field.name]}
                  onChange={selected => onChange({ [field.name]: selected })}
                  placeholder={field.placeholder}
                />
              )
            )}
            {/* Every kind of item has care notes */}
            <div className="attribute-group attribute-group--wide">
              <span className="attribute-group-title">Care Notes</span>
              <textarea
                value={values.careNotes}
                onChange={event => onChange({ careNotes: event.target.value })}
                rows={3}
                placeholder="e.g., Dry clean only, gentle wash, lay flat to dry..."
                className="attribute-textarea"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WardrobeAttributeFields;
