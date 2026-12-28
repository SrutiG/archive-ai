import { useCallback, useEffect, useRef, useState } from 'react';
import type { UserProfile } from '../App';
import { reportFailure } from '../utils/errorReports';

/** Long enough that typing a word is one save. */
const PAUSE_MS = 500;
const SAVED_SHOWN_MS = 2000;

type ProfileChanges = Partial<UserProfile>;
export type SaveState = 'idle' | 'saved' | 'failed';

/**
 * Saves changes to the profile shortly after they are made. `save` must stay the same function between renders.
 * Only one save runs at a time, because the server reads the whole profile and writes it back.
 */
export function useAutoSave(save: (changes: ProfileChanges) => Promise<void>) {
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const unsaved = useRef<ProfileChanges>({});
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastSave = useRef<Promise<void>>(Promise.resolve());

  const saveUnsaved = useCallback(() => {
    clearTimeout(pause.current);
    lastSave.current = lastSave.current.then(async () => {
      const changes = unsaved.current;
      if (Object.keys(changes).length === 0) return;
      unsaved.current = {};
      try {
        await save(changes);
        setSaveState('saved');
      } catch (failure) {
        reportFailure('Could not save the profile', failure);
        // Sent again with the next change, unless that one replaces them
        unsaved.current = { ...changes, ...unsaved.current };
        setSaveState('failed');
      }
    });
  }, [save]);

  const saveSoon = (changes: ProfileChanges) => {
    unsaved.current = { ...unsaved.current, ...changes };
    clearTimeout(pause.current);
    pause.current = setTimeout(saveUnsaved, PAUSE_MS);
  };

  /** For a field that the server may refuse, so that it cannot hold up the others. Throws an error whose message can be shown. */
  const saveAlone = (changes: ProfileChanges): Promise<void> => {
    const saving = lastSave.current.then(() => save(changes));
    lastSave.current = saving.catch(() => {});
    return saving.then(() => setSaveState(current => (current === 'failed' ? current : 'saved')));
  };

  useEffect(() => {
    if (saveState !== 'saved') return;
    const hide = setTimeout(() => setSaveState('idle'), SAVED_SHOWN_MS);
    return () => clearTimeout(hide);
  }, [saveState]);

  // Someone may leave right after a change
  useEffect(() => {
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') saveUnsaved();
    };
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      document.removeEventListener('visibilitychange', saveWhenHidden);
      saveUnsaved();
    };
  }, [saveUnsaved]);

  return { saveState, saveSoon, saveAlone, retry: saveUnsaved };
}
