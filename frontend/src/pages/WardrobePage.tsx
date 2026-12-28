import React, { useState } from 'react';
import './WardrobePage.css';
import ItemList from '../components/ItemList';
import type { WardrobeItem } from '../App';
import { Button, PageHeader } from '../design-system';
import { useItemFilter } from '../hooks/useItemFilter';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import { useLikelyFabrics } from '../hooks/useLikelyFabrics';
import AddItemModal from '../components/AddItemModal';
import ImproveWardrobe from '../components/ImproveWardrobe';
import LoadError from '../components/LoadError';
import MissingFieldsQuiz from '../components/MissingFieldsQuiz';
import { countPieces } from '../utils/suggestedPieces';

interface WardrobePageProps {
  apiUrl: string;
}

const WardrobePage: React.FC<WardrobePageProps> = ({ apiUrl }) => {
  const { items, loading: itemsLoading, loadFailed, reload, addItems, replaceItem, removeItem } = useWardrobeItems();
  const { filter, setFilter } = useItemFilter(items);
  useLikelyFabrics(items, replaceItem);
  const [loading, setLoading] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [aiWarning, setAiWarning] = useState<string | null>(null);

  const [newItemIds, setNewItemIds] = useState<string[]>([]);
  const newItems = items.filter(item => newItemIds.includes(item.id));

  const handleItemsAdded = (added: WardrobeItem[], warning?: string) => {
    setAiWarning(warning ?? null);
    setNewItemIds(added.map(item => item.id));
    addItems(added);
  };

  return (
    <div className="WardrobePage">
      <PageHeader
        title="Your Wardrobe"
        description={itemsLoading || loadFailed ? undefined : countPieces(items.length)}
      >
        <Button variant="primary" size="medium" onClick={() => setShowAddItemModal(true)}>
          + Add clothes
        </Button>
      </PageHeader>

      {aiWarning && (
        <div className="WardrobePage__ai-warning" role="status">
          <span>Item saved. {aiWarning}</span>
          <button type="button" onClick={() => setAiWarning(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {itemsLoading ? (
        <LoadingWardrobe />
      ) : loadFailed ? (
        <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={reload} />
      ) : (
        <>
          <ImproveWardrobe
            items={items}
            isHidden={Boolean(filter.search || filter.category)}
            onItemsAdded={addItems}
            onItemUpdated={replaceItem}
            onItemRemoved={removeItem}
            apiUrl={apiUrl}
          />
          <ItemList
            items={items}
            filter={filter}
            onFilterChange={setFilter}
            onItemDeleted={removeItem}
            onItemUpdated={replaceItem}
            onAddClothes={() => setShowAddItemModal(true)}
            apiUrl={apiUrl}
          />
        </>
      )}

      <AddItemModal
        isOpen={showAddItemModal}
        onClose={() => setShowAddItemModal(false)}
        onItemsAdded={handleItemsAdded}
        onFoundItemsAdded={addItems}
        onItemUpdated={replaceItem}
        ownedTitles={items.map(item => item.title)}
        loading={loading}
        setLoading={setLoading}
        apiUrl={apiUrl}
      />

      {!showAddItemModal && newItems.length > 0 && (
        <MissingFieldsQuiz
          intro="Added to your wardrobe. We couldn't tell a few details, so a quick answer helps."
          items={newItems}
          onItemUpdated={replaceItem}
          onClose={() => setNewItemIds([])}
          apiUrl={apiUrl}
        />
      )}
    </div>
  );
};

const LoadingWardrobe: React.FC = () => (
  <div className="loading-container">
    <div className="loading-spinner"></div>
    <p className="loading-text">Loading your wardrobe...</p>
  </div>
);

export default WardrobePage;

