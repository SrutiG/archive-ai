import React from 'react';
import './SuggestionMarks.css';

interface SuggestionMarksProps {
  suggestions: string[];
  /** The ones that the user would not follow. */
  unwanted: string[];
  onChange: (unwanted: string[]) => void;
}

/** The stylist's suggestions, to mark the bad ones. Only those, because most are fine and rating each takes long. */
const SuggestionMarks: React.FC<SuggestionMarksProps> = ({ suggestions, unwanted, onChange }) => {
  if (suggestions.length === 0) return null;

  const toggle = (suggestion: string) =>
    onChange(unwanted.includes(suggestion) ? unwanted.filter(other => other !== suggestion) : [...unwanted, suggestion]);

  return (
    <fieldset className="SuggestionMarks">
      <legend className="ds-label">Styling suggestions</legend>
      <small>Tick the ones you would not follow.</small>
      {suggestions.map(suggestion => (
        <label key={suggestion}>
          <input type="checkbox" checked={unwanted.includes(suggestion)} onChange={() => toggle(suggestion)} />
          {suggestion}
        </label>
      ))}
    </fieldset>
  );
};

export default SuggestionMarks;
