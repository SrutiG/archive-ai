import React from 'react';
import './FoldToggle.css';

interface FoldToggleProps {
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

/** A full-width line that opens and closes what is below it. */
const FoldToggle: React.FC<FoldToggleProps> = ({ isOpen, onToggle, children }) => (
  <button type="button" className="FoldToggle" aria-expanded={isOpen} onClick={onToggle}>
    <span>{children}</span>
    <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
  </button>
);

export default FoldToggle;
