import React from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import './DialogWindow.css';
import { CloseButton, Heading } from '../design-system';
import ModalDialog from './ModalDialog';

interface DialogWindowProps {
  title: string;
  /** What a screen reader calls the window, if the title alone is not enough. */
  label?: string;
  size?: 'small' | 'medium' | 'large';
  onRequestClose: () => void;
  /** Shows a back button before the title. */
  onBack?: () => void;
  /** Which step of a flow is shown. Each starts at its top, and the window keeps one height, so that its buttons stay in one place. */
  step?: number;
  children: React.ReactNode;
}

/** The frame that every window shares, except the quick questions, which look like a game on purpose. */
const DialogWindow: React.FC<DialogWindowProps> = ({
  title,
  label = title,
  size = 'small',
  onRequestClose,
  onBack,
  step,
  children,
}) => (
  <ModalDialog label={label} className="DialogWindow" onRequestClose={onRequestClose}>
    <div className={`DialogWindow__frame DialogWindow__frame--${size} ${step === undefined ? '' : 'DialogWindow__frame--steps'}`}>
      <header className="DialogWindow__header">
        {onBack && (
          <button type="button" className="DialogWindow__back" onClick={onBack} aria-label="Back">
            <ArrowBackIcon />
          </button>
        )}
        <Heading level={2}>{title}</Heading>
        <CloseButton onClick={onRequestClose} />
      </header>
      <div key={step} className="DialogWindow__content">{children}</div>
    </div>
  </ModalDialog>
);

export default DialogWindow;
