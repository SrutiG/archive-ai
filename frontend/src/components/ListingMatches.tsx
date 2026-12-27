import React, { useState } from 'react';
import './ListingMatches.css';
import type { WardrobeItem } from '../App';
import { Button, Message, type MessageTone } from '../design-system';
import { useListingMatches } from '../hooks/useListingMatches';

/** How to say which details a yes filled in. Details that are not listed here keep their field name. */
const DETAIL_NAMES: Record<string, string> = {
  imageUrl: 'photo',
  formalities: 'formality',
  styleTags: 'style',
  silhouettes: 'silhouette',
};

const describeFilled = (filled: string[], title: string): string => {
  if (filled.length === 0) {
    return `Thanks. ${title} already had everything.`;
  }
  const names = filled.map(field => DETAIL_NAMES[field] ?? field);
  return `Added to ${title}: ${names.join(', ')}.`;
};

interface ListingMatchesProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
}

/** Offers the listings that the server found, then asks "Is this your item?" about one at a time. */
const ListingMatches: React.FC<ListingMatchesProps> = ({ items, onItemUpdated }) => {
  const { matches, answer } = useListingMatches();
  const [isOpen, setIsOpen] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [message, setMessage] = useState<{ tone: MessageTone; text: string } | null>(null);

  const questions = matches.flatMap(({ itemId, listing }) => {
    const item = items.find(({ id }) => id === itemId);
    return item ? [{ item, listing }] : [];
  });
  const question = questions[0];

  if (!question && !message) {
    return null;
  }

  if (!isOpen) {
    return (
      <div className="ListingMatches__open">
        <Button variant="secondary" size="medium" onClick={() => setIsOpen(true)}>
          <span className="ListingMatches__mark" aria-hidden="true">!</span>
          View your matches ({questions.length})
        </Button>
      </div>
    );
  }

  const handleAnswer = async (isMatch: boolean) => {
    setAnswering(true);
    const outcome = await answer(question.item.id, isMatch);
    setAnswering(false);
    if (outcome === 'failed') {
      setMessage({ tone: 'error', text: "We couldn't save your answer. Please try again." });
      return;
    }
    if (outcome === 'already answered' || !isMatch) {
      setMessage(null);
      return;
    }
    onItemUpdated(outcome.item);
    setMessage({ tone: 'success', text: describeFilled(outcome.filled, outcome.item.title) });
  };

  const handleClose = () => {
    setIsOpen(false);
    setMessage(null);
  };

  return (
    <section className="ListingMatches" aria-label="Your matches">
      <button type="button" className="ListingMatches__close" onClick={handleClose} aria-label="Close your matches">
        ×
      </button>
      {message && <Message tone={message.tone} inline className="ListingMatches__message">{message.text}</Message>}
      {question && (
        <div className="ListingMatches__question">
          <img src={question.listing.imageUrl} alt={question.listing.title} referrerPolicy="no-referrer" />
          <div>
            <h2>Is this your {question.item.title}?</h2>
            <p>
              {question.listing.brand && `${question.listing.brand}, `}
              {question.listing.title}
            </p>
            <a href={question.listing.productUrl} target="_blank" rel="noreferrer">
              See it in the shop
            </a>
            <div className="ListingMatches__answers">
              <Button variant="primary" size="small" onClick={() => handleAnswer(true)} disabled={answering}>
                Yes
              </Button>
              <Button variant="secondary" size="small" onClick={() => handleAnswer(false)} disabled={answering}>
                No
              </Button>
              {questions.length > 1 && <small>{questions.length - 1} more to check</small>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default ListingMatches;
