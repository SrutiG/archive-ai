import React from 'react';
import './GeneratedOutfitsHeader.css';
import { Button, Heading, Text } from '../design-system';
import { shortenPlan } from '../utils/outfitPlan';

interface GeneratedOutfitsHeaderProps {
  count: number;
  prompt?: string;
  /** How many of the outfits have no picture yet. */
  undrawnCount: number;
  /** New pictures the user can still make today. Undefined until that is known. */
  picturesLeft?: number;
  onDrawAll: () => void;
}

const GeneratedOutfitsHeader: React.FC<GeneratedOutfitsHeaderProps> = ({
  count,
  prompt,
  undrawnCount,
  picturesLeft,
  onDrawAll,
}) => (
  <header className="GeneratedOutfitsHeader">
    <div className="GeneratedOutfitsHeader__title">
      <Heading level={2}>{`Generated Outfits (${count})`}</Heading>
      {prompt && <Text variant="description">{shortenPlan(prompt)}</Text>}
    </div>
    {picturesLeft !== undefined && (
      <div className="GeneratedOutfitsHeader__pictures">
        {undrawnCount > 1 && picturesLeft >= undrawnCount && (
          <Button variant="secondary" onClick={onDrawAll}>See them all on a mannequin</Button>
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
