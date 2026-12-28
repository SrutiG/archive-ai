import React from 'react';
import type { WardrobeItem } from '../App';
import { Heading } from '../design-system';
import ItemCard from './ItemCard';

const MAX_SHOWN = 8;

interface CategoryRowProps {
  category: string;
  items: WardrobeItem[];
  onSeeAll: () => void;
  onOpenItem: (item: WardrobeItem) => void;
  apiUrl: string;
}

/** The newest pieces of a category, in one row that scrolls sideways. */
const CategoryRow: React.FC<CategoryRowProps> = ({ category, items, onSeeAll, onOpenItem, apiUrl }) => {
  const hiddenCount = items.length - MAX_SHOWN;
  return (
    <section className="CategoryRow" aria-label={category}>
      <div className="CategoryRow__header">
        <Heading level={2}>{category}</Heading>
        {items.length > 1 && (
          <button type="button" className="ItemList__link" onClick={onSeeAll} aria-label={`See all ${items.length} in ${category}`}>
            See all {items.length}
          </button>
        )}
      </div>
      <div className="CategoryRow__items">
        {items.slice(0, MAX_SHOWN).map(item => (
          <ItemCard key={item.id} item={item} onOpen={() => onOpenItem(item)} apiUrl={apiUrl} />
        ))}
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
