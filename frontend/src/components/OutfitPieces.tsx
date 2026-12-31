import React from 'react';
import './OutfitPieces.css';
import type { OutfitPiece } from '../utils/outfitPieces';
import StockPhotoImage from './StockPhotoImage';

/** Each piece of an outfit with its photo and name, also when it was deleted from the wardrobe. */
const OutfitPieces: React.FC<{ pieces: OutfitPiece[]; apiUrl: string }> = ({ pieces, apiUrl }) => (
  <ul className="OutfitPieces">
    {pieces.map(({ item, title, isDeleted }, index) => (
      <li key={index}>
        <div className="OutfitPieces__photo">
          {item ? (
            <StockPhotoImage item={item} apiUrl={apiUrl} alt="" exampleLabel="Example" />
          ) : (
            <span>No longer in your wardrobe</span>
          )}
        </div>
        {title}
        {item && isDeleted && ' (deleted)'}
      </li>
    ))}
  </ul>
);

export default OutfitPieces;
