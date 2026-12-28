import React, { useLayoutEffect, useRef } from 'react';
import './ModalDialog.css';

interface ModalDialogProps {
  label: string;
  /** Sets the shade behind the window, and where the window is. */
  className: string;
  /** Called for Escape and for a press outside. The parent decides if the dialog goes away. */
  onRequestClose: () => void;
  children: React.ReactNode;
}

/** Keeps the keyboard inside while it is there, and gives focus back to the button that opened it. */
const ModalDialog: React.FC<ModalDialogProps> = ({ label, className, onRequestClose, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Taking an open dialog off the page would lose focus
    return () => dialog?.close();
  }, []);

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    // A photo picker inside sends this event too, when it is closed without choosing a file
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    onRequestClose();
  };

  const handleClose = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (event.target !== dialog || dialog.open) return;
    // Chrome closes a dialog on the second Escape in a row, whatever handleCancel says. The parent still wants it.
    dialog.showModal();
  };

  const handleClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) {
      onRequestClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={`ModalDialog ${className}`}
      aria-label={label}
      onCancel={handleCancel}
      onClose={handleClose}
      onClick={handleClick}
    >
      {children}
    </dialog>
  );
};

export default ModalDialog;
