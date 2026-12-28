import React, { useRef } from 'react';
import { Button } from '../design-system';
import type { ItemPhoto } from '../hooks/useItemPhoto';
import './ItemPhotoField.css';

interface ItemPhotoFieldProps {
  photo: ItemPhoto;
  disabled: boolean;
}

const ItemPhotoField: React.FC<ItemPhotoFieldProps> = ({ photo, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const chooseFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      photo.choose(file);
    }
    // So that choosing the same file again after removing it still counts as a change
    event.target.value = '';
  };

  return (
    <div className="form-group">
      <label>Photo</label>
      <div className="ItemPhotoField">
        {photo.preview && (
          <img src={photo.preview} alt="Preview" referrerPolicy="no-referrer" className="ItemPhotoField__preview" />
        )}
        <div className="ItemPhotoField__actions">
          <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={disabled}>
            {photo.preview ? 'Change photo' : 'Add photo'}
          </Button>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={chooseFile} style={{ display: 'none' }} />
          {photo.preview && (
            <button type="button" className="ItemPhotoField__remove" onClick={photo.remove} disabled={disabled}>
              {photo.isNew && photo.hasSavedPhoto ? 'Undo' : 'Remove'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ItemPhotoField;
