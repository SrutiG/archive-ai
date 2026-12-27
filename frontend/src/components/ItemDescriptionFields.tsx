import React from 'react';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ItemFormValues } from '../utils/itemForm';
import ItemMeasurements from './ItemMeasurements';

interface ItemDescriptionFieldsProps {
  values: ItemFormValues;
  onChange: ChangeItem;
  disabled: boolean;
}

const ItemDescriptionFields: React.FC<ItemDescriptionFieldsProps> = ({ values, onChange, disabled }) => (
  <>
    <div className="form-group">
      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        value={values.description}
        onChange={event => onChange({ description: event.target.value })}
        placeholder="Describe the item (color, style, fabric, etc.) - this helps with outfit generation"
        rows={3}
        disabled={disabled}
      />
    </div>
    {values.category && (
      <ItemMeasurements
        category={values.category}
        measurements={values.measurements}
        onChange={measurements => onChange({ measurements })}
        disabled={disabled}
      />
    )}
  </>
);

export default ItemDescriptionFields;
