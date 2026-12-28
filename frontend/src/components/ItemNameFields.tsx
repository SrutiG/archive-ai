import React from 'react';
import { useCategories } from '../hooks/useCategories';
import type { ChangeItem } from '../hooks/useItemForm';
import type { ItemFormValues } from '../utils/itemForm';

interface ItemNameFieldsProps {
  values: ItemFormValues;
  onChange: ChangeItem;
  disabled: boolean;
}

/** What the item is: its title, category and sub-category. */
const ItemNameFields: React.FC<ItemNameFieldsProps> = ({ values, onChange, disabled }) => {
  const { categories, subcategories } = useCategories();
  const { title, category, subCategory } = values;
  // Until the list has loaded, the item's own category must be a choice, or the browser refuses to save
  const categoryOptions = categories.length > 0 || !category ? categories : [category];

  const changeCategory = (nextCategory: string) =>
    onChange({
      category: nextCategory,
      // Left blank, the server works it out from the title
      subCategory: '',
      // Each category is measured differently
      measurements: {},
    });

  return (
    <>
      <div className="form-group">
        <label htmlFor="title">Item Title *</label>
        <input
          type="text"
          id="title"
          value={title}
          onChange={event => onChange({ title: event.target.value })}
          placeholder="e.g., Blue Denim Jacket"
          disabled={disabled}
          required
        />
      </div>

      <div className="category-fields">
        <div className="form-group">
          <label htmlFor="category">Category *</label>
          <select
            id="category"
            value={category}
            onChange={event => changeCategory(event.target.value)}
            disabled={disabled}
            required
          >
            <option value="">Select a category</option>
            {categoryOptions.map(option => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>

        {category && (
          <div className="form-group">
            <label htmlFor="subCategory">Sub-category</label>
            <select
              id="subCategory"
              value={subCategory}
              onChange={event => onChange({ subCategory: event.target.value })}
              disabled={disabled}
            >
              <option value="">Select a sub-category</option>
              {(subcategories[category] ?? ['Other']).map(option => (
                <option key={option} value={option}>{option}</option>
              ))}
            </select>
          </div>
        )}
      </div>
    </>
  );
};

export default ItemNameFields;
