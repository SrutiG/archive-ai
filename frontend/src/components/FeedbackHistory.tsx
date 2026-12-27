import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message, SectionHeader } from '../design-system';
import type { OutfitFeedback } from '../hooks/useOutfitFeedback';
import { formatTitleForDisplay } from '../utils/itemTitles';

interface FeedbackHistoryProps {
  history: OutfitFeedback[];
  items: WardrobeItem[];
  onDelete: (id: string) => Promise<void>;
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
  const [notDeletedId, setNotDeletedId] = useState<string | null>(null);

  if (history.length === 0) {
    return null;
  }

  const handleDelete = async (id: string) => {
    setNotDeletedId(null);
    try {
      await onDelete(id);
    } catch {
      setNotDeletedId(id);
    }
  };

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
                  <Button variant="secondary" size="small" onClick={() => handleDelete(entry.id)} className="delete-feedback-btn">
                    Delete
                  </Button>
                </div>
                {entry.id === notDeletedId && (
                  <Message tone="error" inline className="feedback-delete-error">
                    We couldn't delete this feedback. Please try again.
                  </Message>
                )}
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
