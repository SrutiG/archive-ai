import React from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import StockPhotoImage from './StockPhotoImage';
import VisualizeOutfit from './VisualizeOutfit';

interface GeneratedOutfitCardProps {
  outfit: GeneratedOutfit;
  number: number;
  items: WardrobeItem[];
  isSaving: boolean;
  saveError?: string;
  onRate: (type: FeedbackType) => void;
  onSave: () => void;
  apiUrl: string;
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
}) => {
  const isLiked = Boolean(outfit.liked);
  const pieces = outfit.items.map(title => ({ title, item: items.find(candidate => candidate.title === title) }));
  const itemIds = pieces.flatMap(({ item }) => item?.id ?? []);

  return (
    <div className={`outfit-card ${isLiked ? 'liked' : ''}`}>
      {isLiked && (
        <div className="liked-indicator">
          <span className="liked-icon">✓</span>
          <span className="liked-text">Liked</span>
        </div>
      )}
      <div className="outfit-number">Outfit {number}</div>
      <div className="outfit-items">
        {pieces.map(({ title, item }, index) => (
          <div key={index} className="outfit-item">
            {item && (
              <div className="outfit-item-photo">
                <StockPhotoImage
                  item={item}
                  apiUrl={apiUrl}
                  alt={title}
                  className="outfit-item-image"
                  exampleLabel="Example"
                />
              </div>
            )}
            <span className="outfit-item-title">{title}</span>
          </div>
        ))}
      </div>
      {itemIds.length === pieces.length && <VisualizeOutfit itemIds={itemIds} apiUrl={apiUrl} />}
      <div className="outfit-actions">
        <Button variant="secondary" size="small" onClick={() => onRate('like')} disabled={isSaving || isLiked} className="like-btn">
          {isLiked ? '✓ Liked' : '✓ Like'}
        </Button>
        <Button variant="secondary" size="small" onClick={() => onRate('dislike')} disabled={isSaving} className="dislike-btn">
          ✗ Dislike
        </Button>
        <Button variant="secondary" size="small" onClick={onSave} disabled={isSaving} className="save-outfit-btn">
          {isSaving ? 'Saving...' : '💾 Save'}
        </Button>
      </div>
      {saveError && <Message tone="error" inline className="outfit-save-error">{saveError}</Message>}
      {outfit.justification && (
        <div className="outfit-justification">
          <strong>Why this combination:</strong> {outfit.justification}
        </div>
      )}
      {outfit.stylingSuggestions.length > 0 && (
        <div className="outfit-styling-suggestions">
          <strong>Styling suggestions:</strong>
          <ul>
            {outfit.stylingSuggestions.map((suggestion, index) => (
              <li key={index}>{suggestion}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default GeneratedOutfitCard;
