import React, { useRef } from 'react';
import { Button, Message } from '../design-system';
import { useCamera } from '../hooks/useCamera';
import type { ItemPhoto } from '../hooks/useItemPhoto';
import CameraView from './CameraView';
import './ItemPhotoField.css';

interface ItemPhotoFieldProps {
  photo: ItemPhoto;
  disabled: boolean;
}

const ItemPhotoField: React.FC<ItemPhotoFieldProps> = ({ photo, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const camera = useCamera();

  const chooseFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      photo.choose(file);
    }
    // So that choosing the same file again after removing it still counts as a change
    event.target.value = '';
  };

  const takePhoto = () =>
    camera.startCapture(file => {
      photo.choose(file);
      camera.closeCamera();
    });

  return (
    <div className="form-group">
      <label>Photo</label>
      {camera.isCameraOpen ? (
        <CameraView camera={camera} onCapture={takePhoto} />
      ) : (
        <div className="ItemPhotoField">
          {photo.preview && (
            <img src={photo.preview} alt="Preview" referrerPolicy="no-referrer" className="ItemPhotoField__preview" />
          )}
          <div>
            <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} disabled={disabled}>
              {photo.preview ? 'Change photo' : 'Add photo'}
            </Button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={chooseFile} style={{ display: 'none' }} />
            <div className="ItemPhotoField__links">
              <button type="button" onClick={camera.openCamera} disabled={disabled}>Use camera</button>
              {photo.preview && (
                <button type="button" onClick={photo.remove} disabled={disabled}>
                  {photo.isNew && photo.hasSavedPhoto ? 'Undo' : 'Remove'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {camera.error && <Message tone="error" className="ItemInput__camera-error">{camera.error}</Message>}
    </div>
  );
};

export default ItemPhotoField;
