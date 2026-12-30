import React from 'react';
import './PhotoTile.css';

interface PhotoTileProps {
  title: string;
  /** Shown in place of the title where that would repeat something. */
  shortTitle?: string;
  /** Without one, the tile says that there is no photo yet. */
  imageUrl?: string;
  onClick: () => void;
  disabled?: boolean;
}

/** A large photo with a name under it, to recognize a piece by. Goes in a list with the class `PhotoTiles`. */
const PhotoTile: React.FC<PhotoTileProps> = ({ title, shortTitle = title, imageUrl, onClick, disabled }) => (
  <li>
    <button type="button" className="PhotoTile" onClick={onClick} disabled={disabled} aria-label={title}>
      <span className="PhotoTile__photo">
        {imageUrl ? <img src={imageUrl} alt="" referrerPolicy="no-referrer" /> : 'No photo yet'}
      </span>
      <span className="PhotoTile__title">{shortTitle}</span>
    </button>
  </li>
);

export default PhotoTile;
