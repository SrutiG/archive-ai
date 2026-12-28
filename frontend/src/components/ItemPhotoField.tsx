import React, { useRef } from 'react';
import { Button, Message } from '../design-system';
import { useCamera } from '../hooks/useCamera';
import type { ItemPhoto } from '../hooks/useItemPhoto';
import CameraView from './CameraView';

interface ItemPhotoFieldProps {
  photo: ItemPhoto;
  disabled: boolean;
}

const ADD_LABELS = { take: 'Take Photo', choose: 'Choose File', removeNew: 'Remove' };
const REPLACE_LABELS = { take: 'Take New Photo', choose: 'Choose New File', removeNew: 'Remove New Photo' };

const describePhoto = ({ hasSavedPhoto, isNew }: ItemPhoto) => {
  if (!hasSavedPhoto) return 'Photo (Optional)';
  return isNew ? 'Photo (New photo selected)' : 'Photo (Current photo - optional to change)';
};

const ItemPhotoField: React.FC<ItemPhotoFieldProps> = ({ photo, disabled }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const camera = useCamera();
  const labels = photo.hasSavedPhoto ? REPLACE_LABELS : ADD_LABELS;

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
      <label>{describePhoto(photo)}</label>
      {camera.isCameraOpen ? (
        <CameraView camera={camera} onCapture={takePhoto} />
      ) : (
        <div className="ItemPhotoField__choices">
          <div className="photo-options">
            <Button type="button" variant="secondary" size="medium" onClick={camera.openCamera} disabled={disabled}>
              {labels.take}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="medium"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
            >
              {labels.choose}
            </Button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={chooseFile} style={{ display: 'none' }} />
          </div>
          {photo.preview && (
            <div className="preview-container">
              <img src={photo.preview} alt="Preview" referrerPolicy="no-referrer" className="preview-image" />
              <Button type="button" variant="secondary" size="small" onClick={photo.remove}>
                {photo.isNew ? labels.removeNew : 'Remove Photo'}
              </Button>
            </div>
          )}
        </div>
      )}
      {camera.error && <Message tone="error" className="ItemInput__camera-error">{camera.error}</Message>}
    </div>
  );
};

export default ItemPhotoField;
