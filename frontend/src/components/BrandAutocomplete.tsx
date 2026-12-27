import React from 'react';
import useAutocomplete from '@mui/material/useAutocomplete';
import { BRAND_OPTIONS } from '../constants/wardrobeAttributes';
import './BrandAutocomplete.css';
import Suggestions from './Suggestions';

interface BrandAutocompleteProps {
  id: string;
  selectedBrands: string[];
  onBrandsChange: (brands: string[]) => void;
  disabled?: boolean;
}

const BRANDS = BRAND_OPTIONS.map(({ value }) => value);

const BrandAutocomplete: React.FC<BrandAutocompleteProps> = ({ id, selectedBrands, onBrandsChange, disabled = false }) => {
  const autocomplete = useAutocomplete({
    id,
    multiple: true,
    options: BRANDS,
    value: selectedBrands,
    onChange: (_event, brands) => onBrandsChange(brands),
    filterSelectedOptions: true,
    autoHighlight: true,
    disabled,
  });
  const { getRootProps, getInputProps, getItemProps, setAnchorEl } = autocomplete;

  return (
    <div className="brand-autocomplete" {...getRootProps()}>
      <div className="brand-input-wrapper" ref={setAnchorEl}>
        <input type="text" className="brand-input" placeholder="Search and add brands..." {...getInputProps()} />
        <Suggestions autocomplete={autocomplete} getKey={brand => brand} renderOption={brand => brand} />
      </div>
      {selectedBrands.length > 0 && (
        <div className="selected-brands">
          {selectedBrands.map((brand, index) => (
            <span key={brand} className="brand-tag">
              {brand}
              <button
                type="button"
                onClick={getItemProps({ index }).onDelete}
                className="brand-remove"
                disabled={disabled}
                aria-label={`Remove ${brand}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default BrandAutocomplete;
