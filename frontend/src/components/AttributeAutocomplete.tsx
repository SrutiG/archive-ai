import React, { useMemo } from 'react';
import useAutocomplete from '@mui/material/useAutocomplete';
import Suggestions from './Suggestions';

export interface AutocompleteOption {
  value: string;
  label: string;
}

const isSameOption = (option: AutocompleteOption, other: AutocompleteOption) => option.value === other.value;
const getKey = (option: AutocompleteOption) => option.value;
const getLabel = (option: AutocompleteOption) => option.label;

/** A saved value may be missing from the list, and then it is shown as it was saved. */
const findOption = (options: AutocompleteOption[], value: string): AutocompleteOption =>
  options.find(option => option.value === value) ?? { value, label: value };

interface MultiSelectAutocompleteProps {
  label: string;
  options: AutocompleteOption[];
  values: string[];
  onChange: (values: string[]) => void;
}

export const MultiSelectAutocomplete: React.FC<MultiSelectAutocompleteProps> = ({ label, options, values, onChange }) => {
  // MUI empties the search field whenever it gets a new list, so this one must stay the same between renders
  const selected = useMemo(() => values.map(value => findOption(options, value)), [values, options]);
  const autocomplete = useAutocomplete({
    multiple: true,
    options,
    value: selected,
    onChange: (_event, chosen) => onChange(chosen.map(getKey)),
    isOptionEqualToValue: isSameOption,
    filterSelectedOptions: true,
    autoHighlight: true,
    openOnFocus: true,
  });
  const { getRootProps, getInputLabelProps, getInputProps, getItemProps, setAnchorEl } = autocomplete;

  return (
    <div className="attribute-autocomplete">
      <label className="attribute-group-title" {...getInputLabelProps()}>{label}</label>
      <div className="attribute-autocomplete-control" ref={setAnchorEl} {...getRootProps()}>
        <div className="attribute-chips">
          {selected.map((option, index) => {
            const { key: _key, onDelete, ...chipProps } = getItemProps({ index });
            return (
              <span className="attribute-chip" key={option.value} {...chipProps}>
                {option.label}
                <button type="button" onClick={onDelete} aria-label={`Remove ${option.label}`}>
                  ×
                </button>
              </span>
            );
          })}
          <input type="text" placeholder={selected.length === 0 ? 'Start typing…' : ''} {...getInputProps()} />
        </div>
        <Suggestions autocomplete={autocomplete} getKey={getKey} renderOption={getLabel} />
      </div>
    </div>
  );
};

interface SingleSelectAutocompleteProps {
  label: string;
  options: AutocompleteOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export const SingleSelectAutocomplete: React.FC<SingleSelectAutocompleteProps> = ({
  label,
  options,
  value,
  onChange,
  placeholder = 'Start typing…',
}) => {
  const selected = useMemo(() => (value ? findOption(options, value) : null), [value, options]);
  const autocomplete = useAutocomplete({
    options: selected && !options.includes(selected) ? [...options, selected] : options,
    value: selected,
    onChange: (_event, option) => onChange(option?.value ?? ''),
    isOptionEqualToValue: isSameOption,
    autoHighlight: true,
    openOnFocus: true,
  });
  const { getRootProps, getInputLabelProps, getInputProps, setAnchorEl } = autocomplete;

  return (
    <div className="attribute-autocomplete">
      <label className="attribute-group-title" {...getInputLabelProps()}>{label}</label>
      <div className="attribute-autocomplete-control" ref={setAnchorEl} {...getRootProps()}>
        <input type="text" className="attribute-single-input" placeholder={placeholder} {...getInputProps()} />
        {value && (
          <button type="button" className="attribute-clear" onClick={() => onChange('')} aria-label={`Clear ${label}`}>
            ×
          </button>
        )}
        <Suggestions autocomplete={autocomplete} getKey={getKey} renderOption={getLabel} />
      </div>
    </div>
  );
};
