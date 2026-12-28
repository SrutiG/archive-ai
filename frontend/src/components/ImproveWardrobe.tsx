import React, { useState } from 'react';
import './ImproveWardrobe.css';
import type { WardrobeItem } from '../App';
import { useItemsWithoutPhoto } from '../hooks/useItemsWithoutPhoto';
import { useListingMatches } from '../hooks/useListingMatches';
import { usePieceSuggestions } from '../hooks/usePieceSuggestions';
import { checkMissingFields } from '../utils/checkMissingFields';
import ListingMatches from './ListingMatches';
import PhotoFinder from './PhotoFinder';
import PieceSuggestions from './PieceSuggestions';
import type { Outcome } from './SuggestionOutcome';
import WardrobeProgress from './WardrobeProgress';

interface ImproveWardrobeProps {
  items: WardrobeItem[];
  isHidden: boolean;
  onItemsAdded: (items: WardrobeItem[]) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  onItemRemoved: (id: string) => void;
  apiUrl: string;
}

/** Everything that the app asks about the wardrobe, folded into one line so that the clothes come first. */
const ImproveWardrobe: React.FC<ImproveWardrobeProps> = props => {
  const { items, isHidden, onItemsAdded, onItemUpdated, onItemRemoved, apiUrl } = props;
  // An empty wardrobe has nothing else to show
  const [isOpen, setIsOpen] = useState(items.length === 0);
  const [suggestionOutcome, setSuggestionOutcome] = useState<Outcome | null>(null);
  const itemsWithoutPhoto = useItemsWithoutPhoto(items);
  const { matches } = useListingMatches();
  const { suggestions } = usePieceSuggestions(items.length);

  const thingsToDo = [
    matches.some(({ itemId }) => items.some(({ id }) => id === itemId)),
    checkMissingFields(items).length > 0,
    itemsWithoutPhoto.length > 0,
    !suggestionOutcome && Boolean(suggestions?.kinds.length),
  ].filter(Boolean).length;

  // Stays while it is open, because the last answer can show a message or a way to undo it. An empty wardrobe had no answers.
  if (thingsToDo === 0 && (!isOpen || items.length === 0)) {
    return null;
  }

  const summary = thingsToDo === 1 ? '1 quick thing' : `${thingsToDo} quick things`;
  return (
    <section className="ImproveWardrobe" aria-label="Improve your wardrobe" hidden={isHidden}>
      <button type="button" className="ImproveWardrobe__toggle" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <span>
          <strong>Improve your wardrobe</strong> · {thingsToDo === 0 ? 'all done' : summary}
        </span>
        <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
      </button>
      {/* Hidden instead of removed, so that closing it does not lose a way to undo */}
      <div className="ImproveWardrobe__prompts" hidden={!isOpen}>
        <ListingMatches items={items} onItemUpdated={onItemUpdated} />
        <WardrobeProgress items={items} onItemUpdated={onItemUpdated} apiUrl={apiUrl} />
        <PhotoFinder items={items} onItemUpdated={onItemUpdated} />
        <PieceSuggestions
          itemCount={items.length}
          outcome={suggestionOutcome}
          onOutcome={setSuggestionOutcome}
          onItemsAdded={onItemsAdded}
          onItemRemoved={onItemRemoved}
        />
      </div>
    </section>
  );
};

export default ImproveWardrobe;
