import React from 'react';
import useAutocomplete from '@mui/material/useAutocomplete';
import type { WardrobeItem } from '../App';
import './ItemAutocomplete.css';
import StockPhotoImage from './StockPhotoImage';
import Suggestions from './Suggestions';

interface ItemAutocompleteProps {
  id: string;
  items: WardrobeItem[];
  selectedItems: WardrobeItem[];
  onItemsChange: (items: WardrobeItem[]) => void;
  maxItems?: number;
  disabled?: boolean;
  apiUrl: string;
}

const getKey = (item: WardrobeItem) => item.id;

const ItemAutocomplete: React.FC<ItemAutocompleteProps> = ({
  id,
  items,
  selectedItems,
  onItemsChange,
  maxItems = 3,
  disabled = false,
  apiUrl,
}) => {
  const isFull = selectedItems.length >= maxItems;
  const autocomplete = useAutocomplete({
    id,
    multiple: true,
    options: items,
    value: selectedItems,
    onChange: (_event, selected) => onItemsChange(selected),
    getOptionLabel: item => item.title,
    getOptionKey: getKey,
    isOptionEqualToValue: (item, selected) => item.id === selected.id,
    filterSelectedOptions: true,
    autoHighlight: true,
    openOnFocus: true,
    disabled: disabled || isFull,
  });
  const { getRootProps, getInputProps, getItemProps, setAnchorEl } = autocomplete;
  const placeholder = isFull
    ? `Maximum ${maxItems} items selected`
    : `Search and add items (${selectedItems.length}/${maxItems})...`;

  return (
    <div className="item-autocomplete" {...getRootProps()}>
      {selectedItems.length > 0 && (
        <div className="selected-items">
          {selectedItems.map((item, index) => (
            <span key={item.id} className="item-tag">
              <StockPhotoImage item={item} apiUrl={apiUrl} alt={item.title} className="item-tag-image" />
              <span className="item-tag-title">{item.title}</span>
              <button
                type="button"
                onClick={getItemProps({ index }).onDelete}
                className="item-remove"
                disabled={disabled}
                aria-label={`Remove ${item.title}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="item-input-wrapper" ref={setAnchorEl}>
        <input type="text" className="item-input" placeholder={placeholder} {...getInputProps()} />
        <Suggestions
          autocomplete={autocomplete}
          getKey={getKey}
          renderOption={item => (
            <div className="item-suggestion-content">
              <StockPhotoImage item={item} apiUrl={apiUrl} alt="" className="item-suggestion-image" />
              <div className="item-suggestion-text">
                <span className="item-suggestion-title">{item.title}</span>
                <span className="item-suggestion-category">{item.category}</span>
              </div>
            </div>
          )}
        />
      </div>
    </div>
  );
};

export default ItemAutocomplete;
