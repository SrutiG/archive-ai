import React from 'react';
import { Link } from 'react-router-dom';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import StockPhotoImage from './StockPhotoImage';

interface ClothesAddedProps {
  items: WardrobeItem[];
  onAddMore: () => void;
  onDone: () => void;
  apiUrl: string;
}

/** The end of adding clothes, and what to do next. */
const ClothesAdded: React.FC<ClothesAddedProps> = ({ items, onAddMore, onDone, apiUrl }) => (
  <div className="AddClothes">
    <h3>{items.length === 1 ? '1 piece' : `${items.length} pieces`} added to your wardrobe</h3>
    <ul className="AddClothes__grid">
      {items.map(item => (
        <li key={item.id}>
          <StockPhotoImage item={item} apiUrl={apiUrl} alt={item.title} />
        </li>
      ))}
    </ul>
    <Link className="AddClothes__link" to="/outfits">Make an outfit</Link>
    <button type="button" className="AddClothes__link" onClick={onAddMore}>Add more</button>
    <div className="AddClothes__actions">
      <Button onClick={onDone}>Done</Button>
    </div>
  </div>
);

export default ClothesAdded;
