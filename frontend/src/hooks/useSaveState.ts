import { useState, type FormEvent } from 'react';

/** What to show while a form is saved. `save` throws an error whose message can be shown. */
export function useSaveState(save: () => Promise<void>) {
  const [state, setState] = useState<'editing' | 'saving' | 'saved'>('editing');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState('saving');
    setError(null);
    try {
      await save();
      setState('saved');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to update profile');
      setState('editing');
    }
  };

  /** Takes away "saved" once something has changed since. */
  const markChanged = () => setState('editing');

  return { isSaving: state === 'saving', isSaved: state === 'saved', error, submit, markChanged };
}
