import React, { useState } from 'react';
import './AddItemModal.css';
import AddClothes from './AddClothes';
import ProductSearch, { ProductSearchResult } from './ProductSearch';
import ItemInput from './ItemInput';
import ModalDialog from './ModalDialog';
import type { WardrobeItem } from '../App';
import { apiPost } from '../utils/api';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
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
    <ModalDialog label={TITLES[mode]} className="add-item-modal-overlay" onRequestClose={requestClose}>
      {loading && (
        <div className="add-item-modal-loading-overlay">
          <div className="add-item-modal-loading-spinner"></div>
          <p>Adding item to wardrobe...</p>
        </div>
      )}
      <div className="add-item-modal-container">
        {mode === 'find' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <h2>{TITLES.find}</h2>
              <button className="add-item-modal-close" onClick={requestClose} aria-label="Close">
                <CloseIcon />
              </button>
            </div>
            <div className="add-item-modal-body">
              <AddClothes
                ownedTitles={ownedTitles}
                onItemsAdded={onFoundItemsAdded}
                onItemUpdated={onItemUpdated}
                onDone={closeModal}
                onUnsavedChange={setHasUnsavedInput}
                apiUrl={apiUrl}
              >
                <button type="button" className="AddClothes__link" onClick={() => leaveFor('search')}>{TITLES.search}</button>
                <button type="button" className="AddClothes__link" onClick={() => leaveFor('manual')}>{TITLES.manual}</button>
              </AddClothes>
            </div>
          </div>
        )}

        {mode === 'search' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <button className="add-item-modal-back" onClick={goBack}>
                <ArrowBackIcon /> Back
              </button>
              <h2>{TITLES.search}</h2>
              <button className="add-item-modal-close" onClick={requestClose} aria-label="Close">
                <CloseIcon />
              </button>
            </div>
            <ProductSearch
              onSelectProduct={handleProductSelect}
              onClose={goBack}
            />
          </div>
        )}

        {mode === 'manual' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <button className="add-item-modal-back" onClick={goBack}>
                <ArrowBackIcon /> Back
              </button>
              <h2>{TITLES.manual}</h2>
              <button className="add-item-modal-close" onClick={requestClose} aria-label="Close">
                <CloseIcon />
              </button>
            </div>
            <div className="add-item-modal-body">
              <ItemInput
                onItemAdded={handleManualItemAdded}
                onUnsavedChange={setHasUnsavedInput}
                loading={loading}
                setLoading={setLoading}
              />
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
};

export default AddItemModal;
