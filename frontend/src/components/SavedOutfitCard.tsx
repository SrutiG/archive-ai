import React from 'react';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { formatSavedDate } from '../utils/savedDate';
import type { OutfitPiece } from '../utils/outfitPieces';
import { shortenPlan } from '../utils/outfitPlan';
import StockPhotoImage from './StockPhotoImage';

interface SavedOutfitCardProps {
  outfit: SavedOutfit;
  pieces: OutfitPiece[];
  onOpen: () => void;
  apiUrl: string;
}

/** An outfit at a glance: only pictures. The names are in the dialog that it opens. */
const SavedOutfitCard: React.FC<SavedOutfitCardProps> = ({ outfit, pieces, onOpen, apiUrl }) => (
  <article>
    <button type="button" className="SavedOutfitCard" onClick={onOpen}>
      <span className="SavedOutfitCard__board">
        {outfit.pictureUrl && (
          <img
            className="SavedOutfitCard__picture"
            src={new URL(outfit.pictureUrl, apiUrl).href}
            alt="The outfit on a mannequin"
            loading="lazy"
          />
        )}
        {pieces.map(({ item, title }, index) =>
          item ? (
            <StockPhotoImage key={index} item={item} apiUrl={apiUrl} alt={title} loading="lazy" />
          ) : (
            <span key={index} className="SavedOutfitCard__deleted">Deleted</span>
          )
        )}
      </span>
      {outfit.prompt && <span className="SavedOutfitCard__prompt">{shortenPlan(outfit.prompt)}</span>}
      <span className="SavedOutfitCard__date">{formatSavedDate(outfit.createdAt)}</span>
    </button>
  </article>
);

export default SavedOutfitCard;
