import React from 'react';
import { Button, Message } from '../design-system';
import type { SaveState } from '../hooks/useAutoSave';
import './SaveStatus.css';

/** Floats over the page, so that it is seen from any place on it. */
const SaveStatus: React.FC<{ saveState: SaveState; onRetry: () => void }> = ({ saveState, onRetry }) => (
  <>
    {/* Always on the page, because screen readers only announce a change inside it */}
    <div role="status">{saveState === 'saved' && <p className="SaveStatus SaveStatus--saved">Saved</p>}</div>
    {saveState === 'failed' && (
      <Message tone="error" className="SaveStatus">
        <p>We couldn't save your last change.</p>
        <Button variant="secondary" size="small" onClick={onRetry}>Try again</Button>
      </Message>
    )}
  </>
);

export default SaveStatus;
