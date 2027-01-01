import React from 'react';
import { Link } from 'react-router-dom';
import './GeneratedOutfitCard.css';
import type { WardrobeItem } from '../App';
import { Button, Heading, Message } from '../design-system';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import { describeOutfitComfort } from '../utils/outfitComfort';
import { findOutfitPieces } from '../utils/outfitPieces';
import type { PendingAction } from './GeneratedOutfitList';
import StockPhotoImage from './StockPhotoImage';
import StylingSuggestions from './StylingSuggestions';

interface GeneratedOutfitCardProps {
  outfit: GeneratedOutfit;
  number: number;
  items: WardrobeItem[];
  pendingAction?: PendingAction['name'];
  error?: string;
  isLikeExplained: boolean;
  /** Also saves the outfit. */
  onLike: () => void;
  onExplain: (type: FeedbackType) => void;
  onUndo: () => void;
  /** Opens the window to change its pieces. Missing when one has left the wardrobe. */
  changeButton?: React.ReactNode;
  apiUrl: string;
  /** The space for the outfit's picture. Missing when a piece has left the wardrobe, because then it cannot be drawn. */
  picture?: React.ReactNode;
}

const GeneratedOutfitCard: React.FC<GeneratedOutfitCardProps> = ({
  outfit,
  number,
  items,
  pendingAction,
  error,
  isLikeExplained,
  onLike,
  onExplain,
  onUndo,
  changeButton,
  apiUrl,
  picture,
}) => {
  const isLiked = outfit.likeId !== undefined;
  // An outfit that was liked before a like also saved it still needs to be saved
  const isKept = isLiked && Boolean(outfit.saved);
  const isBusy = pendingAction !== undefined;
  const pieces = findOutfitPieces({ itemIds: [], itemTitles: outfit.items }, items);
  const comfort = describeOutfitComfort(pieces.flatMap(({ item }) => item ?? []));

  return (
    <article className="GeneratedOutfitCard">
      {picture}
      <div className="GeneratedOutfitCard__details">
        <Heading level={3}>Outfit {number}</Heading>
        <ul className="GeneratedOutfitCard__pieces">
          {pieces.map(({ title, item }) => (
            <li key={title}>
              <div className="GeneratedOutfitCard__photo">
                {item && <StockPhotoImage item={item} apiUrl={apiUrl} alt="" exampleLabel="Example" />}
              </div>
              {title}
            </li>
          ))}
        </ul>
        {comfort && <p className="GeneratedOutfitCard__comfort">{comfort}</p>}
        <StylistAdvice outfit={outfit} />
        <div className="GeneratedOutfitCard__actions">
          <Button variant={isKept ? 'primary' : 'secondary'} onClick={onLike} disabled={isBusy || isKept}>
            {describeLike(pendingAction === 'like', isKept)}
          </Button>
          {changeButton}
          {!isKept && (
            <Button variant="secondary" onClick={() => onExplain('dislike')} disabled={isBusy}>
              Dislike
            </Button>
          )}
        </div>
        <div className="GeneratedOutfitCard__next" role="status">
          {isLiked && !isLikeExplained && (
            <button type="button" onClick={() => onExplain('like')}>Say what works</button>
          )}
          {outfit.saved && <Link to="?tab=saved">See saved outfits</Link>}
          {isKept && outfit.savedId && (
            <button type="button" onClick={onUndo} disabled={isBusy} aria-label={`Undo the like of outfit ${number}`}>Undo</button>
          )}
        </div>
        {error && <Message tone="error" inline>{error}</Message>}
      </div>
    </article>
  );
};

function describeLike(isSaving: boolean, isKept: boolean): string {
  if (isSaving) return 'Saving...';
  return isKept ? 'Liked and saved' : 'Like and save';
}

const StylistAdvice: React.FC<{ outfit: GeneratedOutfit }> = ({ outfit: { justification, stylingSuggestions, worn, hairTip } }) => (
  <div className="GeneratedOutfitCard__advice">
    {justification && (
      <section>
        <h4 className="ds-label">Why it works</h4>
        <p>{justification}</p>
      </section>
    )}
    {stylingSuggestions.length > 0 && <StylingSuggestions suggestions={stylingSuggestions} worn={worn} />}
    {hairTip && (
      <section>
        <h4 className="ds-label">Hair</h4>
        <p>{hairTip}</p>
      </section>
    )}
  </div>
);

export default GeneratedOutfitCard;
