import React, { useState } from 'react';
import './ListingMatches.css';
import type { WardrobeItem } from '../App';
import { useUser } from '../contexts/UserContext';
import { Button } from '../design-system';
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

/** Asks "Is this your item?" about listings found in shops, one at a time. */
const ListingMatches: React.FC<ListingMatchesProps> = ({ items, onItemUpdated }) => {
  const { currentUser } = useUser();
  const { matches, itemsLeft, searching, searchFailed, search, answer } = useListingMatches(currentUser?.id);
  const [answering, setAnswering] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!matches || items.length === 0) {
    return null;
  }

  const questions = matches.flatMap(({ itemId, listing }) => {
    const item = items.find(({ id }) => id === itemId);
    return item ? [{ item, listing }] : [];
  });
  const question = questions[0];

  const handleAnswer = async (isMatch: boolean) => {
    setAnswering(true);
    const outcome = await answer(question.item.id, isMatch);
    setAnswering(false);
    if (outcome === 'failed') {
      setMessage("We couldn't save your answer. Please try again.");
      return;
    }
    setMessage(null);
    if (outcome !== 'already answered' && isMatch) {
      onItemUpdated(outcome.item);
      setMessage(describeFilled(outcome.filled, outcome.item.title));
    }
    // Look ahead only for someone who is answering, because every search costs money
    if (questions.length <= 2 && itemsLeft && !searching) {
      search();
    }
  };

  const handleSearch = () => {
    setMessage(null);
    search();
  };

  const status = () => {
    if (searching) {
      return 'Looking for your items in shops. This can take a minute or two, and you can keep using the app.';
    }
    if (searchFailed) {
      return "We couldn't look for your items just now. Please try again later.";
    }
    if (itemsLeft === 0) {
      return 'We have looked for all of your items.';
    }
    if (itemsLeft) {
      return `Nothing to check right now. ${itemsLeft} ${itemsLeft === 1 ? 'item is' : 'items are'} left to look for.`;
    }
    return 'We can look for your items in shops, to add their real photos and missing details.';
  };

  return (
    <section className="ListingMatches" aria-label="Find your items in shops">
      {message && <p role="status">{message}</p>}
      {question ? (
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
      ) : (
        <div className="ListingMatches__search">
          <p>{status()}</p>
          {!searching && itemsLeft !== 0 && (
            <Button variant="secondary" size="small" onClick={handleSearch}>
              {itemsLeft === null ? 'Find my items' : 'Look for more'}
            </Button>
          )}
        </div>
      )}
    </section>
  );
};

export default ListingMatches;
