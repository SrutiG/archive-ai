import React, { useEffect, useRef, useState } from 'react';
import './SavedOutfitDialog.css';
import { Button, Heading, Message } from '../design-system';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import type { OutfitPiece } from '../utils/outfitPieces';
import { formatSavedDate } from '../utils/savedDate';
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const itemIds = pieces.flatMap(({ item }) => item?.id ?? []);

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, []);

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

  const handleClose = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    // React sends this event for the Visualize dialog inside this one too
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <dialog ref={dialogRef} className="SavedOutfitDialog" aria-label="Saved outfit" onClose={handleClose}>
      <Heading level={2}>{formatSavedDate(outfit.createdAt)}</Heading>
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
      {deleteFailed && <Message tone="error" inline>We couldn't delete this outfit. Please try again.</Message>}
      <footer>
        <Button variant="secondary" size="small" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
        {itemIds.length === pieces.length && (
          <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl} hasPicture={Boolean(outfit.pictureUrl)} />
        )}
        <Button size="small" onClick={() => dialogRef.current?.close()}>
          Close
        </Button>
      </footer>
    </dialog>
  );
};

export default SavedOutfitDialog;
