import React, { useState } from 'react';
import './WardrobePage.css';
import ItemList from '../components/ItemList';
import { Button, PageHeader } from '../design-system';
import { useWardrobeItems } from '../hooks/useWardrobeItems';
import AddItemModal from '../components/AddItemModal';
import ListingMatches from '../components/ListingMatches';
import LoadError from '../components/LoadError';
import MissingFieldsButton from '../components/MissingFieldsButton';

interface WardrobePageProps {
  apiUrl: string;
}

const WardrobePage: React.FC<WardrobePageProps> = ({ apiUrl }) => {
  const { items, loading: itemsLoading, loadFailed, reload, replaceItem, removeItem } = useWardrobeItems();
  const [loading, setLoading] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [aiWarning, setAiWarning] = useState<string | null>(null);

  const handleNewItemAdded = (warning?: string) => {
    setAiWarning(warning ?? null);
    reload();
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
        onItemAdded={handleNewItemAdded}
        apiUrl={apiUrl}
        loading={loading}
        setLoading={setLoading}
      />
      
      {!itemsLoading && !loadFailed && (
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

