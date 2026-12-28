import React, { useState } from 'react';
import './ItemList.css';
import type { WardrobeItem } from '../App';
import { Button, Heading } from '../design-system';
import { countCategories, filterItems, listCategories, NO_FILTER, type ItemFilter } from '../utils/filterItems';
import CategoryRow from './CategoryRow';
import CategoryTabs from './CategoryTabs';
import ItemCard from './ItemCard';
import ItemDialog from './ItemDialog';
import ItemFilters from './ItemFilters';
import ItemGrid from './ItemGrid';
import PhotoExample from './PhotoExample';

interface ItemListProps {
  items: WardrobeItem[];
  filter: ItemFilter;
  onFilterChange: (filter: ItemFilter) => void;
  onItemDeleted: (id: string) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  onAddClothes: () => void;
  apiUrl: string;
}

/** A row for each category, or a grid of what the user searched for or chose. */
const ItemList: React.FC<ItemListProps> = props => {
  const { items, filter, onFilterChange, onItemDeleted, onItemUpdated, onAddClothes, apiUrl } = props;
  // The item as it was when opened, so that a refresh of the list cannot undo what the user is typing
  const [openItem, setOpenItem] = useState<WardrobeItem | null>(null);
  const { search, category } = filter;

  if (items.length === 0) {
    return <EmptyWardrobe onAddClothes={onAddClothes} />;
  }

  const found = filterItems(items, { ...NO_FILTER, search });
  const inCategory = filterItems(found, { ...NO_FILTER, category });
  const shownItems = filterItems(inCategory, filter);
  const isOverview = !category && !search;

  const categorySection = (name: string) => {
    const categoryItems = shownItems.filter(item => item.category === name);
    if (isOverview) {
      return (
        <CategoryRow
          key={name}
          category={name}
          cards={categoryItems.map(item => (
            <ItemCard key={item.id} item={item} onOpen={() => setOpenItem(item)} apiUrl={apiUrl} />
          ))}
          onSeeAll={() => onFilterChange({ ...NO_FILTER, category: name })}
        />
      );
    }
    return (
      <section key={name} aria-label={name}>
        <Heading level={2}>{name}</Heading>
        <ItemGrid items={categoryItems} onOpenItem={setOpenItem} apiUrl={apiUrl} />
      </section>
    );
  };

  return (
    <div className="ItemList">
      <input
        type="search"
        className="ItemList__search"
        aria-label="Search your wardrobe"
        placeholder="Search by name, brand or color"
        value={search}
        onChange={event => onFilterChange({ ...NO_FILTER, category, search: event.target.value })}
      />
      <CategoryTabs
        label="Category"
        counts={countCategories(found)}
        chosen={category}
        onChoose={name => onFilterChange({ ...NO_FILTER, search, category: name })}
      />
      {!isOverview && (
        <ItemFilters
          items={inCategory}
          filter={filter}
          shownCount={shownItems.length}
          onChange={details => onFilterChange({ ...filter, ...details })}
        />
      )}

      {shownItems.length === 0 && <NothingFound onShowAll={() => onFilterChange(NO_FILTER)} />}
      {category ? (
        <ItemGrid items={shownItems} onOpenItem={setOpenItem} apiUrl={apiUrl} />
      ) : (
        listCategories(shownItems).map(categorySection)
      )}

      {openItem && (
        <ItemDialog
          item={openItem}
          onItemUpdated={onItemUpdated}
          onItemDeleted={onItemDeleted}
          onClose={() => setOpenItem(null)}
          apiUrl={apiUrl}
        />
      )}
    </div>
  );
};

const EmptyWardrobe: React.FC<Pick<ItemListProps, 'onAddClothes'>> = ({ onAddClothes }) => (
  <div className="ItemList__empty">
    <PhotoExample />
    <Heading level={2}>Start with one photo</Heading>
    <p>
      Lay out a few pieces, take one photo, and we&apos;ll find each one. A top, a bottom and a pair of shoes are enough for
      your first outfits.
    </p>
    <Button onClick={onAddClothes}>Add your first pieces</Button>
    <p>You can also use shop links or type a list.</p>
  </div>
);

const NothingFound: React.FC<{ onShowAll: () => void }> = ({ onShowAll }) => (
  <div className="ItemList__empty">
    <p>Nothing in your wardrobe matches this.</p>
    <Button variant="secondary" onClick={onShowAll}>
      Show everything
    </Button>
  </div>
);

export default ItemList;
