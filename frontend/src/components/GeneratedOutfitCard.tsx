import React from 'react';
import './GeneratedOutfitCard.css';
import type { WardrobeItem } from '../App';
import { Button, Heading, Message } from '../design-system';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import { describeOutfitComfort } from '../utils/outfitComfort';
import { findOutfitPieces } from '../utils/outfitPieces';
import StockPhotoImage from './StockPhotoImage';

interface GeneratedOutfitCardProps {
  outfit: GeneratedOutfit;
  number: number;
  items: WardrobeItem[];
  isSaving: boolean;
  saveError?: string;
  onRate: (type: FeedbackType) => void;
  onSave: () => void;
  apiUrl: string;
  /** The space for the outfit's picture. Missing when a piece has left the wardrobe, because then it cannot be drawn. */
  picture?: React.ReactNode;
}

const GeneratedOutfitCard: React.FC<GeneratedOutfitCardProps> = ({
  outfit,
  number,
  items,
  isSaving,
  saveError,
  onRate,
  onSave,
  apiUrl,
  picture,
}) => {
  const isLiked = Boolean(outfit.liked);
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
          <Button variant={isLiked ? 'primary' : 'secondary'} onClick={() => onRate('like')} disabled={isSaving || isLiked}>
            {isLiked ? 'Liked' : 'Like'}
          </Button>
          <Button variant="secondary" onClick={() => onRate('dislike')} disabled={isSaving}>
            Dislike
          </Button>
          <Button variant="secondary" onClick={onSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save'}
          </Button>
        </div>
        {saveError && <Message tone="error" inline>{saveError}</Message>}
      </div>
    </article>
  );
};

const StylistAdvice: React.FC<{ outfit: GeneratedOutfit }> = ({ outfit: { justification, stylingSuggestions } }) => (
  <div className="GeneratedOutfitCard__advice">
    {justification && (
      <section>
        <Heading level={4}>Why it works</Heading>
        <p>{justification}</p>
      </section>
    )}
    {stylingSuggestions.length > 0 && (
      <section>
        <Heading level={4}>Styling suggestions</Heading>
        <ul>
          {stylingSuggestions.map(suggestion => (
            <li key={suggestion}>{suggestion}</li>
          ))}
        </ul>
      </section>
    )}
  </div>
);

export default GeneratedOutfitCard;
