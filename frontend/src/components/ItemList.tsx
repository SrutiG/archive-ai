import React, { useState } from 'react';
import './ItemList.css';
import { WardrobeItem } from '../App';
import { Button, Heading } from '../design-system';
import { filterItems } from '../utils/filterItems';
import ItemCard from './ItemCard';
import ItemDialog from './ItemDialog';
import WardrobeFilters from './WardrobeFilters';

interface ItemListProps {
  items: WardrobeItem[];
  onItemDeleted: (id: string) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  apiUrl: string;
}

const ItemList: React.FC<ItemListProps> = ({ items, onItemDeleted, onItemUpdated, apiUrl }) => {
  const [viewMode, setViewMode] = useState<'all' | 'category'>('all');
  const [search, setSearch] = useState('');
  const [chosenCategory, setChosenCategory] = useState<string | null>(null);
  // The item as it was when opened, so that a refresh of the list cannot undo what the user is typing
  const [openItem, setOpenItem] = useState<WardrobeItem | null>(null);

  if (items.length === 0) {
    return (
      <div className="ItemList">
        <h2>Your Wardrobe</h2>
        <div className="empty-state">
          <p>No items yet. Add your first item to get started!</p>
        </div>
      </div>
    );
  }

  // The last item of the chosen category may have been deleted or moved to another category
  const category = items.some(item => item.category === chosenCategory) ? chosenCategory : null;
  const shownItems = filterItems(items, { search, category });
  const shownCategories = [...new Set(shownItems.map(item => item.category))];
  const count = shownItems.length === items.length ? `${items.length}` : `${shownItems.length} of ${items.length}`;

  const showEverything = () => {
    setSearch('');
    setChosenCategory(null);
  };

  const renderGrid = (gridItems: WardrobeItem[]) => (
    <div className="items-grid">
      {gridItems.map(item => (
        <ItemCard key={item.id} item={item} onOpen={() => setOpenItem(item)} apiUrl={apiUrl} />
      ))}
    </div>
  );

  return (
    <div className="ItemList">
      <div className="ItemList-header">
        <Heading level={2}>Your Wardrobe ({count} items)</Heading>
        <div className="view-toggle">
          <button
            className={viewMode === 'all' ? 'active' : ''}
            onClick={() => setViewMode('all')}
          >
            All Items
          </button>
          <button
            className={viewMode === 'category' ? 'active' : ''}
            onClick={() => setViewMode('category')}
          >
            By Category
          </button>
        </div>
      </div>

      <WardrobeFilters
        items={items}
        search={search}
        onSearchChange={setSearch}
        category={category}
        onCategoryChange={setChosenCategory}
      />

      {shownItems.length === 0 && (
        <div className="empty-state">
          <p>Nothing in your wardrobe matches this search.</p>
          <Button variant="secondary" onClick={showEverything}>
            Show all items
          </Button>
        </div>
      )}

      {viewMode === 'all' ? (
        renderGrid(shownItems)
      ) : (
        <div className="items-by-category">
          {shownCategories.map(name => {
            const categoryItems = shownItems.filter(item => item.category === name);
            return (
              <div key={name} className="category-section">
                <Heading level={3} className="category-title">
                  {name} ({categoryItems.length})
                </Heading>
                {renderGrid(categoryItems)}
              </div>
            );
          })}
        </div>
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

export default ItemList;
