import React, { useRef } from 'react';
import { Button } from '../design-system';
import type { OwnPhoto } from '../hooks/useOwnPhotos';
import './OwnPhotoField.css';

interface OwnPhotoFieldProps {
  label: string;
  hint: string;
  photos: OwnPhoto[];
  /** With room for one, a new photo replaces the old one. */
  max: number;
  disabled: boolean;
  onAdd: (photos: File[]) => void;
  onDelete: (id: string) => void;
  apiUrl: string;
}

const OwnPhotoField: React.FC<OwnPhotoFieldProps> = ({ label, hint, photos, max, disabled, onAdd, onDelete, apiUrl }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaces = max === 1 && photos.length === 1;
  const room = replaces ? 1 : max - photos.length;

  const addChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? []).slice(0, room);
    if (chosen.length > 0) {
      onAdd(chosen);
    }
    // So that choosing the same file again still counts as a change
    event.target.value = '';
  };

  return (
    <fieldset className="OwnPhotoField" disabled={disabled}>
      <legend className="ds-label">{label}</legend>
      <small>{hint}</small>
      {photos.length > 0 && (
        <ul>
          {photos.map(({ id, imageUrl }, index) => (
            <li key={id}>
              {imageUrl ? (
                // Without Supabase, the photo is a path on the API's own server
                <img src={new URL(imageUrl, apiUrl).href} alt={`${label} ${index + 1}`} />
              ) : (
                <p>This photo is saved, but it can't be shown right now.</p>
              )}
              <button type="button" onClick={() => onDelete(id)} aria-label={`Delete ${label.toLowerCase()} ${index + 1}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <Button variant="secondary" size="small" onClick={() => fileInputRef.current?.click()}>
          {replaces ? 'Change photo' : 'Add photo'}
        </Button>
      )}
      <input ref={fileInputRef} type="file" accept="image/*" multiple={max > 1} aria-label={label} onChange={addChosen} hidden />
    </fieldset>
  );
};

export default OwnPhotoField;
