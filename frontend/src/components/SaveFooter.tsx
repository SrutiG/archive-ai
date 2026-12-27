import React from 'react';
import { Button } from '../design-system';
import type { useSaveState } from '../hooks/useSaveState';

interface SaveFooterProps {
  saving: ReturnType<typeof useSaveState>;
  buttonLabel: string;
  savedMessage: string;
}

/** The end of a profile form: how the save went, and the button. */
const SaveFooter: React.FC<SaveFooterProps> = ({ saving: { isSaving, isSaved, error }, buttonLabel, savedMessage }) => (
  <>
    {error && <div className="error-message">{error}</div>}
    {isSaved && <div className="success-message" role="status">{savedMessage}</div>}
    <Button type="submit" variant="primary" size="large" disabled={isSaving} className="save-btn">
      {isSaving ? 'Saving...' : buttonLabel}
    </Button>
  </>
);

export default SaveFooter;
