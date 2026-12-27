import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, SectionHeader } from '../design-system';
import type { OutfitFeedback } from '../hooks/useOutfitFeedback';
import { formatTitleForDisplay } from '../utils/itemTitles';

interface FeedbackHistoryProps {
  history: OutfitFeedback[];
  items: WardrobeItem[];
  onDelete: (id: string) => void;
}

/** What the items are called now. Items deleted since, and older entries without ids, keep their saved titles. */
const currentTitles = ({ itemIds, itemTitles }: OutfitFeedback, items: WardrobeItem[]): string[] => {
  if (itemIds.length === 0) {
    return itemTitles.map(formatTitleForDisplay);
  }
  return itemIds.map((id, index) => {
    const item = items.find(candidate => candidate.id === id);
    return item?.title ?? formatTitleForDisplay(itemTitles[index] ?? `Item ${index + 1}`);
  });
};

const FeedbackHistory: React.FC<FeedbackHistoryProps> = ({ history, items, onDelete }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (history.length === 0) {
    return null;
  }

  return (
    <div className="feedback-section">
      <button className="feedback-toggle-btn" onClick={() => setIsOpen(!isOpen)}>
        {isOpen ? '▼' : '▶'} Feedback History ({history.length})
      </button>

      {isOpen && (
        <div className="feedback-list">
          <SectionHeader title="Your Feedback" />
          <div className="feedback-items">
            {history.map(entry => (
              <div key={entry.id} className={`feedback-item ${entry.type}`}>
                <div className="feedback-header">
                  <span className={`feedback-type ${entry.type}`}>{entry.type === 'like' ? '✓ Liked' : '✗ Disliked'}</span>
                  <span className="feedback-date">{new Date(entry.createdAt).toLocaleDateString()}</span>
                  <Button variant="secondary" size="small" onClick={() => onDelete(entry.id)} className="delete-feedback-btn">
                    Delete
                  </Button>
                </div>
                <div className="feedback-outfit">{currentTitles(entry, items).join(' + ')}</div>
                {entry.feedback && <div className="feedback-text">"{entry.feedback}"</div>}
                {entry.prompt && (
                  <div className="feedback-prompt">
                    <small>Context: {entry.prompt}</small>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedbackHistory;
