import React, { useState } from 'react';
import './NameField.css';
import { useUser } from '../contexts/UserContext';
import { Button } from '../design-system';
import { apiPut } from '../utils/api';
import { reportFailure } from '../utils/errorReports';

/** The name shown in the menu, with a way to change it. */
const NameField: React.FC = () => {
  const { currentUser, refreshUser } = useUser();
  const savedName = currentUser?.name ?? '';
  const [draft, setDraft] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  if (draft === undefined) {
    return (
      <p className="NameField">
        Your name: <strong>{savedName}</strong>
        <button type="button" onClick={() => setDraft(savedName)} aria-label="Change your name">
          Change
        </button>
      </p>
    );
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setHasFailed(false);
    try {
      const response = await apiPut('/api/me', { name: draft });
      if (!response.ok) throw new Error(`Status ${response.status}`);
      await refreshUser();
      setDraft(undefined);
    } catch (error) {
      reportFailure('Could not change the name', error);
      setHasFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="NameField" onSubmit={save}>
      <label htmlFor="userName">Your name</label>
      <input
        id="userName"
        type="text"
        value={draft}
        onChange={event => setDraft(event.target.value)}
        autoComplete="name"
        maxLength={80}
        pattern=".*\S.*"
        title="Enter a name"
        required
        autoFocus
      />
      <Button type="submit" disabled={isSaving}>Save</Button>
      {hasFailed && <p role="alert">We couldn't save your name. Please try again.</p>}
    </form>
  );
};

export default NameField;
