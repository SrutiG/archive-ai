import React, { useState } from 'react';
import { Button, Message } from '../design-system';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import type { OutfitPiece } from '../utils/outfitPieces';
import StockPhotoImage from './StockPhotoImage';
import VisualizeOutfit from './VisualizeOutfit';

interface SavedOutfitCardProps {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
  onDelete: (id: string) => Promise<boolean>;
  apiUrl: string;
}

const SavedOutfitCard: React.FC<SavedOutfitCardProps> = ({ outfit, pieces, onDelete, apiUrl }) => {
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
    <article className="SavedOutfitCard">
      <ul className="SavedOutfitCard__pieces">
        {pieces.map(({ item, title }, index) => (
          <li key={index}>
            <div className="SavedOutfitCard__photo">
              {item ? (
                <StockPhotoImage item={item} apiUrl={apiUrl} alt="" exampleLabel="Example" loading="lazy" />
              ) : (
                <span>No longer in your wardrobe</span>
              )}
            </div>
            {title}
          </li>
        ))}
      </ul>
      {outfit.prompt && (
        <details>
          <summary>What you asked for</summary>
          <p>{outfit.prompt}</p>
        </details>
      )}
      {deleteFailed && <Message tone="error" inline>We couldn't delete this outfit. Please try again.</Message>}
      <footer>
        <small>Saved {new Date(outfit.createdAt).toLocaleDateString()}</small>
        <div className="SavedOutfitCard__actions">
          {itemIds.length === pieces.length && <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl} />}
          <Button variant="secondary" size="small" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </div>
      </footer>
    </article>
  );
};

export default SavedOutfitCard;
