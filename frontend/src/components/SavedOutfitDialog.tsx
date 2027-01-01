import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import './SavedOutfitDialog.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { useOutfitPictures } from '../hooks/useOutfitPictures';
import { SAVED_OUTFITS, type SavedOutfit } from '../hooks/useSavedOutfits';
import { knownItems, ownedItems, type OutfitPiece } from '../utils/outfitPieces';
import { formatSavedDate } from '../utils/savedDate';
import { saveChangedOutfit } from '../utils/saveOutfit';
import ChangeOutfitDialog from './ChangeOutfitDialog';
import DialogWindow from './DialogWindow';
import OutfitPictureSpace from './OutfitPictureSpace';
import OutfitPieces from './OutfitPieces';
import SavedOutfitNotes from './SavedOutfitNotes';
import VisualizeOutfit from './VisualizeOutfit';

interface SavedOutfitDialogProps {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
  items: WardrobeItem[];
  pictures: ReturnType<typeof useOutfitPictures>;
  onDelete: (id: string) => Promise<boolean>;
  /** Called with the id of the new outfit, after the user changed this one and saved it. */
  onChanged: (id: string) => void;
  onClose: () => void;
  apiUrl: string;
}

/** One saved outfit up close, with the name of each piece and what can be done with it. */
const SavedOutfitDialog: React.FC<SavedOutfitDialogProps> = props => {
  const { outfit, pieces, items, pictures, onDelete, onChanged, onClose, apiUrl } = props;
  const queryClient = useQueryClient();
  const [isChanging, setIsChanging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const itemIds = ownedItems(pieces).map(({ id }) => id);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this saved outfit?')) return;

    setDeleting(true);
    setDeleteFailed(false);
    const deleted = await onDelete(outfit.id);
    if (!deleted) {
      setDeleting(false);
      setDeleteFailed(true);
    }
  };

  const known = knownItems(pieces);

  const saveChange = async (changedIds: string[]) => {
    const changedFrom = known.map(({ id }) => id);
    const { id } = await saveChangedOutfit({ itemIds: changedIds, changedFrom, prompt: outfit.prompt });
    void pictures.drawIfMissing(changedIds, changedFrom);
    await queryClient.invalidateQueries({ queryKey: SAVED_OUTFITS });
    onChanged(id);
  };

  if (isChanging) {
    return (
      <ChangeOutfitDialog
        original={known}
        deletedIds={known.filter(({ id }) => !itemIds.includes(id)).map(({ id }) => id)}
        items={items}
        pictures={pictures}
        saveLabel="Save as a new outfit"
        note="The outfit you started from stays as it is."
        onSave={saveChange}
        onClose={() => setIsChanging(false)}
        apiUrl={apiUrl}
      />
    );
  }

  const picture = pictures.find(itemIds);

  return (
    <DialogWindow title={formatSavedDate(outfit.createdAt)} label="Saved outfit" size="large" onRequestClose={onClose}>
      <div className="SavedOutfitDialog__content">
        {outfit.pictureUrl && (
          <img
            className="SavedOutfitDialog__picture"
            src={new URL(outfit.pictureUrl, apiUrl).href}
            alt="The outfit, drawn by AI"
          />
        )}
        {!outfit.pictureUrl && (picture.isBeingDrawn || picture.failure) && (
          <OutfitPictureSpace
            picture={picture}
            itemIds={itemIds}
            canDraw={pictures.remaining !== 0}
            isOnMe={pictures.isOnMe}
            onDraw={() => pictures.draw([itemIds])}
            apiUrl={apiUrl}
          />
        )}
        <div className="SavedOutfitDialog__details">
          <OutfitPieces pieces={pieces} apiUrl={apiUrl} />
          <SavedOutfitNotes outfit={outfit} />
        </div>
      </div>
      <div className="DialogWindow__actions">
        {deleteFailed && <Message tone="error" inline>We couldn't delete this outfit. Please try again.</Message>}
        <Button variant="link" className="DialogWindow__apart" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
        {itemIds.length === pieces.length && (
          <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl} hasPicture={Boolean(outfit.pictureUrl)} />
        )}
        {known.length === pieces.length && <Button size="small" onClick={() => setIsChanging(true)}>Change it</Button>}
      </div>
    </DialogWindow>
  );
};

export default SavedOutfitDialog;
