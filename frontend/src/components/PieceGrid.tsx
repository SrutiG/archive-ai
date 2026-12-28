import React from 'react';
import type { WardrobeItem } from '../App';
import './PieceGrid.css';
import StockPhotoImage from './StockPhotoImage';

interface PieceGridProps {
  items: WardrobeItem[];
  pickedIds: string[];
  onChange: (pickedIds: string[]) => void;
  disabled: boolean;
  apiUrl: string;
}

/** Pieces to pick from by tapping their pictures. */
const PieceGrid: React.FC<PieceGridProps> = ({ items, pickedIds, onChange, disabled, apiUrl }) => {
  const toggle = (id: string) =>
    onChange(pickedIds.includes(id) ? pickedIds.filter(other => other !== id) : [...pickedIds, id]);

  return (
    <ul className="PieceGrid">
      {items.map(item => (
        <li key={item.id}>
          <button
            type="button"
            aria-label={item.title}
            aria-pressed={pickedIds.includes(item.id)}
            onClick={() => toggle(item.id)}
            disabled={disabled}
          >
            <StockPhotoImage item={item} apiUrl={apiUrl} />
            {item.title}
          </button>
        </li>
      ))}
    </ul>
  );
};

export default PieceGrid;
