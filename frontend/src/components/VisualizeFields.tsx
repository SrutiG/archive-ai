import React, { useState } from 'react';
import { Button, Message } from '../design-system';
import { useOwnPhotos, type OwnPhotoKind } from '../hooks/useOwnPhotos';
import type { ProfileFieldsProps } from '../utils/profileFields';
import ChoiceChips from './ChoiceChips';
import LoadError from './LoadError';
import OwnPhotoField from './OwnPhotoField';

const FIGURES = [
  { value: 'plain-mannequin', label: 'A plain mannequin', uses: 'Uses nothing about you.' },
  { value: 'mannequin', label: 'A mannequin like me', uses: 'Uses your height, weight, measurements, body shape and hair from your profile.' },
  { value: 'me', label: 'Me', uses: 'Uses your photos below.' },
] as const;

const PHOTO_KINDS: { kind: OwnPhotoKind; label: string; hint: string; max: number }[] = [
  {
    kind: 'full-length',
    label: 'Full-length photo',
    hint: 'From head to shoes, facing the camera, in fitted clothes. Not in a mirror, because that flips you.',
    max: 1,
  },
  {
    kind: 'face',
    label: 'Photos of your face',
    hint: 'Optional, up to 4. Try straight on and a little to each side, in daylight, with your hair the way you usually wear it.',
    max: 4,
  },
];

/** Who wears the outfits in pictures, and the photos needed to draw the user. */
const VisualizeFields: React.FC<ProfileFieldsProps & { apiUrl: string }> = ({ profile, onChange, apiUrl }) => {
  const { ownPhotos, loadFailed, reload, isSaving, error, add, remove, removePictures } = useOwnPhotos();

  if (loadFailed) {
    return <LoadError message="We couldn't load your photos." onRetry={reload} />;
  }
  if (!ownPhotos) {
    return <p>Loading your photos...</p>;
  }

  const canShowMe = ownPhotos.photos.some(({ kind }) => kind === 'full-length');
  const choices = FIGURES.filter(({ value }) => canShowMe || value !== 'me');
  const chosen = choices.find(({ value }) => value === profile.visualizeOn)?.value ?? 'mannequin';

  return (
    <div className="profile-grid">
      <ChoiceChips
        name="visualizeOn"
        label="Show outfits on"
        hint={canShowMe ? 'For new pictures. The ones you have stay.' : 'For new pictures. Add a full-length photo below to see outfits on you.'}
        choices={choices}
        value={chosen}
        onChange={figure => onChange({ visualizeOn: choices.find(({ value }) => value === figure)?.value })}
      />
      <p role="status">{FIGURES.find(({ value }) => value === chosen)?.uses}</p>
      <p className="OwnPhotos__rules">
        Only add photos of yourself, and only if you are 18 or older. They are stored privately. While "Me" is picked,
        they are sent to OpenAI with each new picture. AI can change how you look, so a picture is a guess and not a mirror.
      </p>
      {PHOTO_KINDS.map(({ kind, ...field }) => (
        <OwnPhotoField
          key={kind}
          {...field}
          photos={ownPhotos.photos.filter(photo => photo.kind === kind)}
          disabled={isSaving}
          onAdd={photos => void add(kind, photos)}
          onDelete={id => void remove(id)}
          apiUrl={apiUrl}
        />
      ))}
      <div role="status">{isSaving && <p>Saving...</p>}</div>
      {error && <Message tone="error" inline>{error}</Message>}
      {ownPhotos.pictureCount > 0 && (
        <DeletePictures count={ownPhotos.pictureCount} disabled={isSaving} onDelete={() => void removePictures()} />
      )}
    </div>
  );
};

const DeletePictures: React.FC<{ count: number; disabled: boolean; onDelete: () => void }> = ({ count, disabled, onDelete }) => {
  const [isAsking, setIsAsking] = useState(false);
  const pictures = count === 1 ? '1 picture' : `${count} pictures`;

  if (!isAsking) {
    return (
      <div>
        <p>The app has made {pictures} of you. Deleting your photos keeps them.</p>
        <Button variant="secondary" size="small" onClick={() => setIsAsking(true)} disabled={disabled}>
          Delete the pictures of me
        </Button>
      </div>
    );
  }
  return (
    <div>
      <p>Delete {pictures} of you, with any grades you gave them? This can't be undone.</p>
      <div className="DeletePictures__actions">
        <Button size="small" onClick={onDelete} disabled={disabled}>Delete {pictures}</Button>
        <Button variant="secondary" size="small" onClick={() => setIsAsking(false)} disabled={disabled}>Keep them</Button>
      </div>
    </div>
  );
};

export default VisualizeFields;
