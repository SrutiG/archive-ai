import React, { useState } from 'react';
import './WardrobePage.css';
import ItemList from '../components/ItemList';
import type { WardrobeItem } from '../App';
import { Button, PageHeader } from '../design-system';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import { useLikelyFabrics } from '../hooks/useLikelyFabrics';
import AddItemModal from '../components/AddItemModal';
import ListingMatches from '../components/ListingMatches';
import LoadError from '../components/LoadError';
import PhotoFinder from '../components/PhotoFinder';
import MissingFieldsButton from '../components/MissingFieldsButton';
import MissingFieldsQuiz from '../components/MissingFieldsQuiz';
import PieceSuggestions from '../components/PieceSuggestions';

interface WardrobePageProps {
  apiUrl: string;
}

const WardrobePage: React.FC<WardrobePageProps> = ({ apiUrl }) => {
  const { items, loading: itemsLoading, loadFailed, reload, addItems, replaceItem, removeItem } = useWardrobeItems();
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
        description="Search your items, or choose one to edit or delete it."
      />

      <div className="WardrobePage__actions">
        <Button variant="primary" size="medium" onClick={() => setShowAddItemModal(true)}>
          + Add Item
        </Button>
      </div>
      
      {aiWarning && (
        <div className="WardrobePage__ai-warning" role="status">
          <span>Item saved. {aiWarning}</span>
          <button type="button" onClick={() => setAiWarning(null)} aria-label="Dismiss">×</button>
        </div>
      )}

      {itemsLoading ? (
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p className="loading-text">Loading your wardrobe...</p>
        </div>
      ) : loadFailed ? (
        <LoadError message="We couldn't load your wardrobe. Your items are safe." onRetry={reload} />
      ) : (
        <>
          <ListingMatches items={items} onItemUpdated={replaceItem} />
          <PhotoFinder items={items} onItemUpdated={replaceItem} />
          <PieceSuggestions itemCount={items.length} onItemsAdded={addItems} onItemRemoved={removeItem} />
          <ItemList 
            items={items} 
            onItemDeleted={removeItem}
            onItemUpdated={replaceItem}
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
      
      {!itemsLoading && !loadFailed && !showAddItemModal && (
        <MissingFieldsButton
          items={items}
          onItemUpdated={replaceItem}
          apiUrl={apiUrl}
        />
      )}
    </div>
  );
};

export default WardrobePage;

