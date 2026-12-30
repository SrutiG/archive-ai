import React, { useState } from 'react';
import './AddItemModal.css';
import AddClothes from './AddClothes';
import DialogWindow from './DialogWindow';
import ProductSearch, { ProductSearchResult } from './ProductSearch';
import ItemInput from './ItemInput';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import { reportFailure } from '../utils/errorReports';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemsAdded: (items: WardrobeItem[], aiWarning?: string) => void;
  /** Pieces found in photos, links and lists, whose details the user has already checked. */
  onFoundItemsAdded: (items: WardrobeItem[]) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  /** The titles in the user's wardrobe, to point out what they may be adding twice. */
  ownedTitles: string[];
  loading: boolean;
  setLoading: (loading: boolean) => void;
  apiUrl: string;
}

type AddMode = 'find' | 'search' | 'manual';

const TITLES: Record<AddMode, string> = { find: 'Add clothes', search: 'Search shops', manual: 'Fill in a form' };

const AddItemModal: React.FC<AddItemModalProps> = ({
  isOpen,
  onClose,
  onItemsAdded,
  onFoundItemsAdded,
  onItemUpdated,
  ownedTitles,
  loading,
  setLoading,
  apiUrl,
}) => {
  const [mode, setMode] = useState<AddMode>('find');
  const [hasUnsavedInput, setHasUnsavedInput] = useState(false);

  if (!isOpen) return null;

  const showMode = (next: AddMode) => {
    setHasUnsavedInput(false);
    setMode(next);
  };

  const confirmDiscard = () =>
    !hasUnsavedInput || window.confirm('Discard what you entered? It has not been added to your wardrobe.');

  const leaveFor = (next: AddMode) => {
    if (confirmDiscard()) {
      showMode(next);
    }
  };
  const goBack = () => leaveFor('find');

  const closeModal = () => {
    showMode('find');
    onClose();
  };

  const requestClose = () => {
    if (confirmDiscard()) {
      closeModal();
    }
  };

  /** Returns what to tell the user if the product was not added. */
  const handleProductSelect = async (product: ProductSearchResult): Promise<string | null> => {
    setLoading(true);
    try {
      const response = await apiPost('/api/items/from-product', { product });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add product');
      }

      const { aiWarning, ...item } = await response.json();
      onItemsAdded([item], aiWarning);
      closeModal();
      return null;
    } catch (err) {
      reportFailure('Could not add a product', err);
      return err instanceof Error ? err.message : 'Failed to add product';
    } finally {
      setLoading(false);
    }
  };

  const handleManualItemAdded = (item: WardrobeItem, aiWarning?: string) => {
    onItemsAdded([item], aiWarning);
    closeModal();
  };

  return (
    <DialogWindow
      title={TITLES[mode]}
      size="medium"
      onRequestClose={requestClose}
      onBack={mode === 'find' ? undefined : goBack}
    >
      {loading && (
        <div className="AddItemModal__loading">
          <div className="loading-spinner"></div>
          <p className="loading-text">Adding item to wardrobe...</p>
        </div>
      )}
      {mode === 'find' && (
        <AddClothes
          ownedTitles={ownedTitles}
          onItemsAdded={onFoundItemsAdded}
          onItemUpdated={onItemUpdated}
          onDone={closeModal}
          onUnsavedChange={setHasUnsavedInput}
          apiUrl={apiUrl}
          onSearchShops={() => leaveFor('search')}
          onFillInForm={() => leaveFor('manual')}
        />
      )}
      {mode === 'search' && <ProductSearch onSelectProduct={handleProductSelect} onClose={goBack} />}
      {mode === 'manual' && (
        <ItemInput
          onItemAdded={handleManualItemAdded}
          onUnsavedChange={setHasUnsavedInput}
          loading={loading}
          setLoading={setLoading}
        />
      )}
    </DialogWindow>
  );
};

export default AddItemModal;
