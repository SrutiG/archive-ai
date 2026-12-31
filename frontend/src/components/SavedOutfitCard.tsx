import React from 'react';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { formatSavedDate } from '../utils/savedDate';
import type { OutfitPiece } from '../utils/outfitPieces';
import { shortenPlan } from '../utils/outfitPlan';
import StockPhotoImage from './StockPhotoImage';

/** The board in SavedOutfits.css has room for this many, with or without a picture of the outfit. */
const MAX_TILES = 8;

interface SavedOutfitCardProps {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
  onOpen: () => void;
  apiUrl: string;
}

/** An outfit at a glance: only pictures. The names are in the dialog that it opens. */
const SavedOutfitCard: React.FC<SavedOutfitCardProps> = ({ outfit, pieces, onOpen, apiUrl }) => {
  const shown = pieces.length > MAX_TILES ? pieces.slice(0, MAX_TILES - 1) : pieces;
  const hiddenCount = pieces.length - shown.length;
  return (
    <article>
      <button type="button" className="SavedOutfitCard" onClick={onOpen}>
        <span className="SavedOutfitCard__board">
          {outfit.pictureUrl && (
            <img
              className="SavedOutfitCard__picture"
              src={new URL(outfit.pictureUrl, apiUrl).href}
              alt="The outfit, drawn by AI"
              loading="lazy"
            />
          )}
          {shown.map(({ item, title, isDeleted }, index) => {
            const photo = item && <StockPhotoImage key={index} item={item} apiUrl={apiUrl} alt={title} loading="lazy" />;
            return isDeleted ? (
              <span key={index} className="SavedOutfitCard__deleted">
                {photo}
                <span>Deleted</span>
              </span>
            ) : (
              photo
            );
          })}
          {hiddenCount > 0 && <span className="SavedOutfitCard__more">+{hiddenCount}</span>}
        </span>
        {outfit.prompt && <span className="SavedOutfitCard__prompt">{shortenPlan(outfit.prompt)}</span>}
        <span className="SavedOutfitCard__date">{formatSavedDate(outfit.createdAt)}</span>
      </button>
    </article>
  );
};

export default SavedOutfitCard;
