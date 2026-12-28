import React from 'react';
import './CategoryRow.css';
import './ItemList.css';
import { Heading } from '../design-system';

const MAX_SHOWN = 8;

interface CategoryRowProps {
  category: string;
  /** All of them, the newest first. */
  cards: React.ReactElement[];
  onSeeAll: () => void;
}

/** The newest pieces or outfits of a category, in one row that scrolls sideways. */
const CategoryRow: React.FC<CategoryRowProps> = ({ category, cards, onSeeAll }) => {
  const hiddenCount = cards.length - MAX_SHOWN;
  return (
    <section className="CategoryRow" aria-label={category}>
      <div className="CategoryRow__header">
        <Heading level={2}>{category}</Heading>
        {cards.length > 1 && (
          <button type="button" className="ItemList__link" onClick={onSeeAll} aria-label={`See all ${cards.length} in ${category}`}>
            See all {cards.length}
          </button>
        )}
      </div>
      <div className="CategoryRow__items">
        {cards.slice(0, MAX_SHOWN)}
        {hiddenCount > 0 && (
          <button type="button" className="CategoryRow__more" onClick={onSeeAll}>
            +{hiddenCount} more
          </button>
        )}
      </div>
    </section>
  );
};

export default CategoryRow;
