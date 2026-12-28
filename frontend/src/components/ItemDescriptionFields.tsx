import React from 'react';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ShopPage } from '../hooks/useShopPage';
import type { ItemFormValues } from '../utils/itemForm';
import ItemMeasurements from './ItemMeasurements';
import ShopLinkField from './ShopLinkField';

interface ItemDescriptionFieldsProps {
  values: ItemFormValues;
  onChange: ChangeItem;
  shopPage?: ShopPage;
  disabled: boolean;
}

const ItemDescriptionFields: React.FC<ItemDescriptionFieldsProps> = ({ values, onChange, shopPage, disabled }) => (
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
    <ShopLinkField
      link={values.productUrl}
      onChange={productUrl => onChange({ productUrl })}
      shopPage={shopPage}
      disabled={disabled}
    />
    {values.category && (
      <ItemMeasurements
        category={values.category}
        subCategory={values.subCategory}
        measurements={values.measurements}
        onChange={measurements => onChange({ measurements })}
        disabled={disabled}
      />
    )}
  </>
);

export default ItemDescriptionFields;
