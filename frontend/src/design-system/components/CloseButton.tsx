import React from 'react';
import CloseIcon from '@mui/icons-material/Close';
import './CloseButton.css';

export interface CloseButtonProps {
  onClick: () => void;
  /** What a screen reader says. */
  label?: string;
}

const CloseButton: React.FC<CloseButtonProps> = ({ onClick, label = 'Close' }) => (
  <button type="button" className="ds-close-button" onClick={onClick} aria-label={label}>
    <CloseIcon />
  </button>
);

export default CloseButton;
