import React, { useState } from 'react';
import { HAT_TYPES } from '../constants/hats';
import { BAG_SIZE_OPTIONS } from '../constants/wardrobeAttributes';
import type { Measurements } from '../utils/itemForm';
import './MoreMeasurements.css';

interface MeasurementField {
  name: string;
  label: string;
  placeholder: string;
  /** Sizes such as "M" or "42 EU" are text. The rest are numbers. */
  isText?: boolean;
  choices?: string[];
}

const SIZE: MeasurementField = {
  name: 'size', label: 'Size', placeholder: 'S, M or 8', isText: true,
};
const BAG_SIZE: MeasurementField = {
  name: 'size', label: 'Size', placeholder: 'Select a size', isText: true, choices: BAG_SIZE_OPTIONS.map(({ value }) => value),
};
const SHOE_SIZE: MeasurementField = {
  name: 'shoeSize', label: 'Shoe Size', placeholder: '9 or 42 EU', isText: true,
};
const RING_SIZE: MeasurementField = { name: 'size', label: 'Ring Size', placeholder: '7', isText: true };
const BELT_SIZE: MeasurementField = { name: 'size', label: 'Belt Size', placeholder: '32 or 85 cm', isText: true };
const CHEST: MeasurementField = { name: 'chest', label: 'Chest (inches)', placeholder: '38' };
const LENGTH: MeasurementField = { name: 'length', label: 'Length (inches)', placeholder: '28' };
const SHOULDER: MeasurementField = { name: 'shoulder', label: 'Shoulder to Shoulder (inches)', placeholder: '18' };
const WAIST: MeasurementField = { name: 'waist', label: 'Waist (inches)', placeholder: '32' };
const INSEAM: MeasurementField = { name: 'inseam', label: 'Inseam (inches)', placeholder: '32' };

/** The first is the size, which stays in view. */
const FIELDS_BY_CATEGORY: Record<string, MeasurementField[]> = {
  Tops: [SIZE, CHEST, LENGTH],
  Outerwear: [SIZE, CHEST, LENGTH, SHOULDER],
  Bottoms: [SIZE, WAIST, INSEAM, LENGTH],
  Dresses: [SIZE, WAIST, LENGTH],
  Shoes: [SHOE_SIZE],
  Bags: [BAG_SIZE],
  Accessories: [],
  Jewelry: [],
};
/** Kinds that are measured differently from the rest of their category. */
const FIELDS_BY_SUBCATEGORY: Record<string, MeasurementField[]> = {
  Skirt: [SIZE, WAIST, LENGTH],
  Belt: [BELT_SIZE],
  ...Object.fromEntries(HAT_TYPES.map(type => [type, [SIZE]])),
  Gloves: [SIZE],
  Tights: [SIZE],
  Socks: [SIZE],
  Ring: [RING_SIZE],
};

/** A bag saved before there were choices can have any size, and editing it must not lose that. */
const withSavedValue = (choices: string[], saved?: string | number) =>
  saved && !choices.includes(String(saved)) ? [String(saved), ...choices] : choices;

interface MeasurementFieldInputProps {
  field: MeasurementField;
  value?: string | number;
  onChange: (entered: string) => void;
  disabled: boolean;
}

const MeasurementFieldInput: React.FC<MeasurementFieldInputProps> = ({ field, value, onChange, disabled }) => {
  const { name, label, placeholder, isText, choices } = field;
  const id = `measurement-${name}`;
  return (
    <div className="measurement-field">
      <label className="ds-label" htmlFor={id}>{label}</label>
      {choices ? (
        <select id={id} value={value || ''} onChange={event => onChange(event.target.value)} disabled={disabled}>
          <option value="">{placeholder}</option>
          {withSavedValue(choices, value).map(choice => (
            <option key={choice} value={choice}>{choice}</option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={isText ? 'text' : 'number'}
          step={isText ? undefined : '0.5'}
          value={value || ''}
          onChange={event => onChange(event.target.value)}
          placeholder={placeholder}
          disabled={disabled}
        />
      )}
    </div>
  );
};

interface ItemMeasurementsProps {
  category: string;
  subCategory: string;
  measurements: Measurements;
  onChange: (measurements: Measurements) => void;
  disabled: boolean;
}

/** The size, and the measurements that few people fill in, which are closed until asked for. */
const ItemMeasurements: React.FC<ItemMeasurementsProps> = ({ category, subCategory, measurements, onChange, disabled }) => {
  const [size, ...others] = FIELDS_BY_SUBCATEGORY[subCategory] ?? FIELDS_BY_CATEGORY[category] ?? [SIZE];
  // Decided once, so that it does not close while the user empties a field
  const [startsOpen] = useState(others.some(({ name }) => measurements[name]));
  if (!size) return null;

  const changeField = ({ name, isText }: MeasurementField, entered: string) => {
    const { [name]: _previous, ...unchanged } = measurements;
    onChange(entered ? { ...unchanged, [name]: isText ? entered : Number(entered) } : unchanged);
  };
  const renderField = (field: MeasurementField) => (
    <MeasurementFieldInput
      key={field.name}
      field={field}
      value={measurements[field.name]}
      onChange={entered => changeField(field, entered)}
      disabled={disabled}
    />
  );

  return (
    <>
      <div className="form-group">{renderField(size)}</div>
      {others.length > 0 && (
        <details className="MoreMeasurements form-group" open={startsOpen}>
          <summary className="ds-label">
            <span>
              More measurements <small>{describeFields(others)}</small>
            </span>
          </summary>
          <div className="measurements-grid">{others.map(renderField)}</div>
        </details>
      )}
    </>
  );
};

/** "Chest, length" */
const describeFields = (fields: MeasurementField[]): string => {
  const names = fields.map(({ name }) => name).join(', ');
  return names.charAt(0).toUpperCase() + names.slice(1);
};

export default ItemMeasurements;
