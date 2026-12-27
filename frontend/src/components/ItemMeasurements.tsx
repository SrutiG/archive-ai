import React from 'react';
import { BAG_SIZE_OPTIONS } from '../constants/wardrobeAttributes';
import type { Measurements } from '../utils/itemForm';

interface MeasurementField {
  name: string;
  label: string;
  placeholder: string;
  /** Sizes such as "M" or "42 EU" are text. The rest are numbers. */
  isText?: boolean;
  choices?: string[];
}

const SIZE: MeasurementField = {
  name: 'size', label: 'Size (e.g., S, M, L, XL)', placeholder: 'S, M, L, XL...', isText: true,
};
const BAG_SIZE: MeasurementField = {
  name: 'size', label: 'Size', placeholder: 'Select a size', isText: true, choices: BAG_SIZE_OPTIONS.map(({ value }) => value),
};
const SHOE_SIZE: MeasurementField = {
  name: 'shoeSize', label: 'Shoe Size (e.g., 9, 10.5, 42 EU)', placeholder: '9 or 42 EU', isText: true,
};
const CHEST: MeasurementField = { name: 'chest', label: 'Chest (inches)', placeholder: '38' };
const LENGTH: MeasurementField = { name: 'length', label: 'Length (inches)', placeholder: '28' };
const SHOULDER: MeasurementField = { name: 'shoulder', label: 'Shoulder to Shoulder (inches)', placeholder: '18' };
const WAIST: MeasurementField = { name: 'waist', label: 'Waist (inches)', placeholder: '32' };
const INSEAM: MeasurementField = { name: 'inseam', label: 'Inseam (inches)', placeholder: '32' };

const FIELDS_BY_CATEGORY: Record<string, MeasurementField[]> = {
  Tops: [SIZE, CHEST, LENGTH],
  Outerwear: [SIZE, CHEST, LENGTH, SHOULDER],
  Bottoms: [SIZE, WAIST, INSEAM, LENGTH],
  Dresses: [SIZE, WAIST, LENGTH],
  Shoes: [SIZE, SHOE_SIZE],
  Bags: [BAG_SIZE],
};

/** A bag saved before there were choices can have any size, and editing it must not lose that. */
const withSavedValue = (choices: string[], saved?: string | number) =>
  saved && !choices.includes(String(saved)) ? [String(saved), ...choices] : choices;

interface ItemMeasurementsProps {
  category: string;
  measurements: Measurements;
  onChange: (measurements: Measurements) => void;
  disabled: boolean;
}

const ItemMeasurements: React.FC<ItemMeasurementsProps> = ({ category, measurements, onChange, disabled }) => {
  const changeField = ({ name, isText }: MeasurementField, entered: string) => {
    const { [name]: _previous, ...others } = measurements;
    if (!entered) {
      onChange(others);
      return;
    }
    onChange({ ...others, [name]: isText ? entered : Number(entered) });
  };

  return (
    <div className="form-group">
      <label>Measurements (Optional)</label>
      <div className="measurements-grid">
        {(FIELDS_BY_CATEGORY[category] ?? [SIZE]).map(field => (
          <div key={field.name} className="measurement-field">
            <label htmlFor={`measurement-${field.name}`}>{field.label}</label>
            {field.choices ? (
              <select
                id={`measurement-${field.name}`}
                value={measurements[field.name] || ''}
                onChange={event => changeField(field, event.target.value)}
                disabled={disabled}
              >
                <option value="">{field.placeholder}</option>
                {withSavedValue(field.choices, measurements[field.name]).map(choice => (
                  <option key={choice} value={choice}>{choice}</option>
                ))}
              </select>
            ) : (
              <input
                id={`measurement-${field.name}`}
                type={field.isText ? 'text' : 'number'}
                step={field.isText ? undefined : '0.5'}
                value={measurements[field.name] || ''}
                onChange={event => changeField(field, event.target.value)}
                placeholder={field.placeholder}
                disabled={disabled}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ItemMeasurements;
