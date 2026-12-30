import React from 'react';
import './GeneratedOutfitsHeader.css';
import { Button, Heading } from '../design-system';

interface GeneratedOutfitsHeaderProps {
  count: number;
  /** How many of the outfits have no picture yet. */
  undrawnCount: number;
  /** New pictures the user can still make today. Undefined until that is known. */
  picturesLeft?: number;
  /** Whether new pictures show the user, and not a mannequin. */
  isOnMe: boolean;
  onDrawAll: () => void;
}

const GeneratedOutfitsHeader: React.FC<GeneratedOutfitsHeaderProps> = ({
  count,
  undrawnCount,
  picturesLeft,
  isOnMe,
  onDrawAll,
}) => (
  <header className="GeneratedOutfitsHeader">
    <Heading level={2}>{count === 1 ? '1 outfit' : `${count} outfits`}</Heading>
    {picturesLeft !== undefined && (
      <div className="GeneratedOutfitsHeader__pictures">
        {undrawnCount > 1 && picturesLeft >= undrawnCount && (
          <Button variant="secondary" onClick={onDrawAll}>{isOnMe ? 'See them all on me' : 'See them all on a mannequin'}</Button>
        )}
        <p>{describePicturesLeft(picturesLeft)}</p>
      </div>
    )}
  </header>
);

function describePicturesLeft(picturesLeft: number): string {
  if (picturesLeft === 0) return 'No new pictures left today';
  return picturesLeft === 1 ? '1 new picture left today' : `${picturesLeft} new pictures left today`;
}

export default GeneratedOutfitsHeader;
