import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import SeeThroughQuestion, { mayBeSeeThrough } from './SeeThroughQuestion';
import './PieceGrid.css';
import StockPhotoImage from './StockPhotoImage';

interface ClothesAddedProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
  onAddMore: () => void;
  onDone: () => void;
  apiUrl: string;
}

/** The end of adding clothes: one question about them all, and then what to do next. */
const ClothesAdded: React.FC<ClothesAddedProps> = ({ items, onItemUpdated, onAddMore, onDone, apiUrl }) => {
  const itemsToAsk = items.filter(mayBeSeeThrough);
  const [isAsking, setIsAsking] = useState(itemsToAsk.length > 0);

  if (isAsking) {
    return <SeeThroughQuestion items={itemsToAsk} onItemUpdated={onItemUpdated} onAnswered={() => setIsAsking(false)} apiUrl={apiUrl} />;
  }

  return (
    <div className="AddClothes">
      <h3>{items.length === 1 ? '1 piece' : `${items.length} pieces`} added to your wardrobe</h3>
      <ul className="PieceGrid">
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
};

export default ClothesAdded;
