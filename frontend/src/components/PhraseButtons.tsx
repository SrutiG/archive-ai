import React from 'react';
import './PhraseButtons.css';

interface PhraseButtonsProps {
  /** Says what a phrase is for, to screen readers. */
  label: string;
  phrases: readonly string[];
  onPick: (phrase: string) => void;
  disabled?: boolean;
}

/** Words that help the user fill in the text box above them. */
const PhraseButtons: React.FC<PhraseButtonsProps> = ({ label, phrases, onPick, disabled }) => (
  <div className="PhraseButtons" role="group" aria-label={label}>
    {phrases.map(phrase => (
      <button key={phrase} type="button" onClick={() => onPick(phrase)} disabled={disabled}>
        {phrase}
      </button>
    ))}
  </div>
);

export default PhraseButtons;
