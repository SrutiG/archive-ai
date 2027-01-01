import React, { useState } from 'react';
import './ChangeOutfitDialog.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { useOutfitChange } from '../hooks/useOutfitChange';
import type { OutfitPictureState, useOutfitPictures } from '../hooks/useOutfitPictures';
import DialogWindow from './DialogWindow';
import OutfitPictureSpace from './OutfitPictureSpace';
import OutfitSlots from './OutfitSlots';

interface ChangeOutfitDialogProps {
  /** The pieces of the outfit to start from. */
  original: WardrobeItem[];
  /** Those of them that are no longer in the wardrobe. They start as taken off. */
  deletedIds?: string[];
  items: WardrobeItem[];
  pictures: ReturnType<typeof useOutfitPictures>;
  saveLabel: string;
  /** Said under the buttons. */
  note?: string;
  /** Throws an error whose message can be shown. */
  onSave: (itemIds: string[]) => Promise<void>;
  onClose: () => void;
  apiUrl: string;
}

const idsOf = (pieces: WardrobeItem[]): string[] => pieces.map(({ id }) => id);

function useSaving(onSave: ChangeOutfitDialogProps['onSave']) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();

  const save = async (itemIds: string[]) => {
    setIsSaving(true);
    setError(undefined);
    try {
      await onSave(itemIds);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to save outfit');
      setIsSaving(false);
    }
  };

  return { isSaving, error, save };
}

/** An outfit to change piece by piece. Only a new picture costs money, so that is one button for all the changes. */
const ChangeOutfitDialog: React.FC<ChangeOutfitDialogProps> = props => {
  const { original, deletedIds = [], items, pictures, saveLabel, note, onSave, onClose, apiUrl } = props;
  const change = useOutfitChange(original, deletedIds);
  const { isSaving, error, save } = useSaving(onSave);
  const itemIds = idsOf(change.worn);
  const picture = pictures.find(itemIds);
  const shownUrl = change.earlier.map(pieces => pictures.find(idsOf(pieces)).imageUrl).find(Boolean);
  const isDrawn = picture.isBeingDrawn || Boolean(picture.imageUrl);
  const canDraw = itemIds.length > 0 && pictures.remaining !== 0;
  const draw = () => void pictures.draw([itemIds], idsOf(original));

  const close = () => {
    if (!change.isChanged || window.confirm('Leave without saving your changes?')) onClose();
  };

  return (
    <DialogWindow title="Change this outfit" size="large" onRequestClose={close}>
      <div className="ChangeOutfitDialog">
        <div className="ChangeOutfitDialog__picture">
          <LatestPicture url={picture.isBeingDrawn ? undefined : shownUrl} apiUrl={apiUrl}>
            <OutfitPictureSpace {...{ picture, itemIds, canDraw, apiUrl }} isOnMe={pictures.isOnMe} onDraw={draw} />
          </LatestPicture>
        </div>
        <OutfitSlots change={change} deletedIds={deletedIds} items={items} apiUrl={apiUrl} />
      </div>
      <ChangeActions
        status={describePicture(picture, change.isChanged, pictures.remaining !== 0)}
        note={note}
        // Without any picture, the empty space for it says why drawing failed
        error={error ?? (shownUrl && picture.failure)}
        onUndo={change.canUndo ? change.undo : undefined}
        onUpdatePicture={change.canSave && canDraw && !isDrawn ? draw : undefined}
        onSave={change.canSave ? () => void save(itemIds) : undefined}
        saveLabel={saveLabel}
        isSaving={isSaving}
      />
    </DialogWindow>
  );
};

/** Before there is a picture, the children. */
const LatestPicture: React.FC<{ url?: string; apiUrl: string; children: React.ReactNode }> = ({ url, apiUrl, children }) =>
  // Without Supabase, the picture is a path on the API's own server
  url ? <img src={new URL(url, apiUrl).href} alt="The outfit, drawn by AI" /> : children;

/** A button whose action is missing cannot be pressed now. */
interface ChangeActionsProps {
  status: string;
  note?: string;
  error?: string;
  onUndo?: () => void;
  onUpdatePicture?: () => void;
  onSave?: () => void;
  saveLabel: string;
  isSaving: boolean;
}

const ChangeActions: React.FC<ChangeActionsProps> = ({ status, note, error, onUndo, onUpdatePicture, onSave, saveLabel, isSaving }) => (
  <div className="DialogWindow__actions ChangeOutfitDialog__actions">
    <div className="ChangeOutfitDialog__status" role="status">
      <p>{status}</p>
      {note && <p>{note}</p>}
    </div>
    {error && <Message tone="error" inline>{error}</Message>}
    <Button variant="link" onClick={onUndo} disabled={!onUndo || isSaving}>Undo</Button>
    <Button variant="secondary" onClick={onUpdatePicture} disabled={!onUpdatePicture || isSaving}>Update picture</Button>
    <Button onClick={onSave} disabled={!onSave || isSaving}>{isSaving ? 'Saving...' : saveLabel}</Button>
  </div>
);

function describePicture({ imageUrl, isBeingDrawn }: OutfitPictureState, isChanged: boolean, hasPicturesLeft: boolean): string {
  if (isBeingDrawn) return 'Drawing your changes. This takes about 10 seconds.';
  if (!isChanged) return 'Take off, swap or add as much as you like. It costs nothing until you ask for a picture.';
  if (imageUrl) return 'The picture shows your changes.';
  if (!hasPicturesLeft) return "Your changes are not in the picture. You've used all of today's new pictures.";
  return 'Your changes are not in the picture yet. A new one costs 5 to 8¢, and is also drawn when you save.';
}

export default ChangeOutfitDialog;
