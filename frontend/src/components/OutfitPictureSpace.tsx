import React from 'react';
import './OutfitPictureSpace.css';
import { Button, Message } from '../design-system';
import type { OutfitPictureState } from '../hooks/useOutfitPictures';
import VisualizeOutfit from './VisualizeOutfit';

interface OutfitPictureSpaceProps {
  picture: OutfitPictureState;
  itemIds: string[];
  /** False once today's pictures are used up. */
  canDraw: boolean;
  /** Whether a new picture shows the user, and not a mannequin. */
  isOnMe: boolean;
  onDraw: () => void;
  apiUrl: string;
}

/** Where an outfit's picture goes. Until there is one, a button to have it drawn, because each picture costs money. */
const OutfitPictureSpace: React.FC<OutfitPictureSpaceProps> = ({ picture, itemIds, canDraw, isOnMe, onDraw, apiUrl }) => {
  const { imageUrl, isBeingDrawn, failure } = picture;

  if (imageUrl) {
    return (
      <div className="OutfitPictureSpace">
        <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl}>
          {/* Without Supabase, the picture is a path on the API's own server */}
          <img src={new URL(imageUrl, apiUrl).href} alt="The outfit, drawn by AI" />
        </VisualizeOutfit>
        <p className="OutfitPictureSpace__source">Drawn by AI, so details can differ.</p>
      </div>
    );
  }

  if (isBeingDrawn) {
    return (
      <div className="OutfitPictureSpace OutfitPictureSpace--drawing" role="status">
        <MannequinOutline />
        <p>Drawing this outfit. A picture takes about {isOnMe ? 25 : 10} seconds.</p>
      </div>
    );
  }

  return (
    <div className="OutfitPictureSpace OutfitPictureSpace--empty">
      <MannequinOutline />
      <div>
        <Button variant="secondary" onClick={onDraw} disabled={!canDraw}>{isOnMe ? 'See it on me' : 'See it on a mannequin'}</Button>
        {failure && <Message tone="error" inline>{failure}</Message>}
      </div>
    </div>
  );
};

const MannequinOutline: React.FC = () => (
  <svg viewBox="0 0 100 230" fill="currentColor" aria-hidden="true">
    <ellipse cx="50" cy="19" rx="12" ry="16" />
    <path d="M45 34h10v10l17 6c5 2 7 5 8 10l6 54-6 2-10-44-3 30 5 34-6 88h-9l-7-82-7 82h-9l-6-88 5-34-3-30-10 44-6-2 6-54c1-5 3-8 8-10l17-6z" />
  </svg>
);

export default OutfitPictureSpace;
