import React from 'react';
import type { UseAutocompleteReturnValue } from '@mui/material/useAutocomplete';
import './Suggestions.css';

interface SuggestionsProps<T> {
  autocomplete: Pick<
    UseAutocompleteReturnValue<T, boolean, boolean, false>,
    'popupOpen' | 'groupedOptions' | 'getListboxProps' | 'getOptionProps' | 'inputValue'
  >;
  getKey: (option: T) => string;
  renderOption: (option: T) => React.ReactNode;
}

/** The list that opens under a search field. */
function Suggestions<T>({ autocomplete, getKey, renderOption }: SuggestionsProps<T>) {
  const { popupOpen, getListboxProps, getOptionProps, inputValue } = autocomplete;
  // Nothing here is grouped, so these are plain options
  const options = autocomplete.groupedOptions as T[];

  if (!popupOpen) return null;
  if (options.length === 0) {
    return inputValue.trim() ? <div className="suggestions suggestions--empty">No matches</div> : null;
  }
  return (
    <ul className="suggestions" {...getListboxProps()}>
      {options.map((option, index) => (
        <li {...getOptionProps({ option, index })} key={getKey(option)}>
          {renderOption(option)}
        </li>
      ))}
    </ul>
  );
}

export default Suggestions;
