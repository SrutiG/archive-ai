import React from 'react';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ItemFormValues } from '../utils/itemForm';
import ItemMeasurements from './ItemMeasurements';

interface ItemDescriptionFieldsProps {
  values: ItemFormValues;
  onChange: ChangeItem;
  disabled: boolean;
}

const isWebPage = (link: string) => /^https?:\/\//i.test(link);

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
    <div className="form-group">
      <label htmlFor="productUrl">Link to the shop</label>
      <input
        id="productUrl"
        type="url"
        value={values.productUrl}
        onChange={event => onChange({ productUrl: event.target.value })}
        placeholder="https://"
        disabled={disabled}
      />
      {isWebPage(values.productUrl) && (
        <a href={values.productUrl} target="_blank" rel="noreferrer">See it in the shop</a>
      )}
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
