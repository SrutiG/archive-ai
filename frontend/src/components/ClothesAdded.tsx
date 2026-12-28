import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import { canBeLayered } from '../utils/questionFit';
import SeeThroughQuestion, { mayBeSeeThrough } from './SeeThroughQuestion';
import './PieceGrid.css';
import SortQuestion from './SortQuestion';
import StockPhotoImage from './StockPhotoImage';

interface ClothesAddedProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
  onAddMore: () => void;
  onDone: () => void;
  apiUrl: string;
}

/** The end of adding clothes: a question or two about them all, and then what to do next. */
const ClothesAdded: React.FC<ClothesAddedProps> = ({ items, onItemUpdated, onAddMore, onDone, apiUrl }) => {
  const [pieces, setPieces] = useState(items);
  const maybeSeeThrough = pieces.filter(mayBeSeeThrough);
  const [isAskingSeeThrough, setIsAskingSeeThrough] = useState(maybeSeeThrough.length > 0);
  // Sheer pieces are layered too, so this waits for the answer to the first question
  const layered = pieces.filter(canBeLayered);
  const [isAskingLayering, setIsAskingLayering] = useState(true);

  const update = (updated: WardrobeItem) => {
    setPieces(current => current.map(piece => (piece.id === updated.id ? updated : piece)));
    onItemUpdated(updated);
  };

  if (isAskingSeeThrough) {
    return (
      <SeeThroughQuestion
        items={maybeSeeThrough}
        onItemUpdated={update}
        onAnswered={() => setIsAskingSeeThrough(false)}
        apiUrl={apiUrl}
      />
    );
  }

  if (isAskingLayering && layered.length > 0) {
    return (
      <div className="AddClothes">
        <SortQuestion field="layering" items={layered} onItemUpdated={update} onNext={() => setIsAskingLayering(false)} apiUrl={apiUrl} />
      </div>
    );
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
