import React, { useState } from 'react';
import './SavedOutfitDialog.css';
import { Button, Message } from '../design-system';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import type { OutfitPiece } from '../utils/outfitPieces';
import { formatSavedDate } from '../utils/savedDate';
import DialogWindow from './DialogWindow';
import SavedOutfitNotes from './SavedOutfitNotes';
import StockPhotoImage from './StockPhotoImage';
import VisualizeOutfit from './VisualizeOutfit';

interface SavedOutfitDialogProps {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
  onDelete: (id: string) => Promise<boolean>;
  onClose: () => void;
  apiUrl: string;
}

/** One saved outfit up close, with the name of each piece and what can be done with it. */
const SavedOutfitDialog: React.FC<SavedOutfitDialogProps> = ({ outfit, pieces, onDelete, onClose, apiUrl }) => {
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const itemIds = pieces.flatMap(({ item }) => item?.id ?? []);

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

  return (
    <DialogWindow title={formatSavedDate(outfit.createdAt)} label="Saved outfit" size="large" onRequestClose={onClose}>
      <div className="SavedOutfitDialog__content">
        {outfit.pictureUrl && (
          <img
            className="SavedOutfitDialog__picture"
            src={new URL(outfit.pictureUrl, apiUrl).href}
            alt="The outfit on a mannequin"
          />
        )}
        <div className="SavedOutfitDialog__details">
          <ul className="SavedOutfitDialog__pieces">
            {pieces.map(({ item, title }, index) => (
              <li key={index}>
                <div className="SavedOutfitDialog__photo">
                  {item ? (
                    <StockPhotoImage item={item} apiUrl={apiUrl} alt="" exampleLabel="Example" />
                  ) : (
                    <span>No longer in your wardrobe</span>
                  )}
                </div>
                {title}
              </li>
            ))}
          </ul>
          <SavedOutfitNotes outfit={outfit} />
        </div>
      </div>
      <div className="DialogWindow__actions">
        {deleteFailed && <Message tone="error" inline>We couldn't delete this outfit. Please try again.</Message>}
        <Button variant="secondary" size="small" className="SavedOutfitDialog__delete" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
        {itemIds.length === pieces.length && (
          <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl} hasPicture={Boolean(outfit.pictureUrl)} />
        )}
      </div>
    </DialogWindow>
  );
};

export default SavedOutfitDialog;
