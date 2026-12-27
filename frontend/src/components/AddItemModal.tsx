import React, { useState } from 'react';
import './AddItemModal.css';
import ProductSearch, { ProductSearchResult } from './ProductSearch';
import EasyItemInputModal from './EasyItemInputModal';
import ItemInput from './ItemInput';
import type { WardrobeItem } from '../App';
import { Message } from '../design-system';
import { apiPost } from '../utils/api';
import SearchIcon from '@mui/icons-material/Search';
import AddLinkIcon from '@mui/icons-material/AddLink';
import DescriptionIcon from '@mui/icons-material/Description';
import EditIcon from '@mui/icons-material/Edit';
import CloseIcon from '@mui/icons-material/Close';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { reportFailure } from '../utils/errorReports';

interface AddItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemsAdded: (items: WardrobeItem[], aiWarning?: string) => void;
  loading: boolean;
  setLoading: (loading: boolean) => void;
}

type AddMode = 'select' | 'search' | 'batch' | 'manual' | 'link';

const AddItemModal: React.FC<AddItemModalProps> = ({
  isOpen,
  onClose,
  onItemsAdded,
  loading,
  setLoading,
}) => {
  const [mode, setMode] = useState<AddMode>('select');
  const [loadingMessage, setLoadingMessage] = useState<string>('Adding item to wardrobe...');

  const [hasUnsavedInput, setHasUnsavedInput] = useState(false);

  if (!isOpen) return null;

  const showMode = (next: AddMode) => {
    setHasUnsavedInput(false);
    setMode(next);
  };

  const confirmDiscard = () =>
    !hasUnsavedInput || window.confirm('Discard what you entered? It has not been added to your wardrobe.');

  const goBack = () => {
    if (confirmDiscard()) {
      showMode('select');
    }
  };

  const closeModal = () => {
    showMode('select');
    onClose();
  };

  const requestClose = () => {
    if (confirmDiscard()) {
      closeModal();
    }
  };

  const markUnsaved = () => setHasUnsavedInput(true);

  /** Returns what to tell the user if the product was not added. */
  const handleProductSelect = async (product: ProductSearchResult): Promise<string | null> => {
    setLoadingMessage('Adding item to wardrobe...');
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

  // The form stays open to show what was added and what was skipped.
  const handleItemsCreated = (items: WardrobeItem[], aiWarning?: string) => {
    setHasUnsavedInput(false);
    onItemsAdded(items, aiWarning);
  };

  const handleManualItemAdded = (item: WardrobeItem, aiWarning?: string) => {
    onItemsAdded([item], aiWarning);
    closeModal();
  };

  return (
    <div className="add-item-modal-overlay" onClick={requestClose}>
      {loading && (
        <div className="add-item-modal-loading-overlay">
          <div className="add-item-modal-loading-spinner"></div>
          <p>{loadingMessage}</p>
        </div>
      )}
      <div className="add-item-modal-container" onClick={(e) => e.stopPropagation()}>
        {mode === 'select' && (
          <>
            <div className="add-item-modal-header">
              <h2>Add Item to Wardrobe</h2>
              <button className="add-item-modal-close" onClick={requestClose}>
                <CloseIcon />
              </button>
            </div>
            <div className="add-item-modal-options">
              <button
                className="add-item-option"
                onClick={() => showMode('search')}
                disabled={loading}
              >
                <div className="add-item-option-icon">
                  <SearchIcon />
                </div>
                <div className="add-item-option-content">
                  <h3>Search Products</h3>
                  <p>Search for products online and add them with automatic metadata</p>
                </div>
              </button>
              <button
                className="add-item-option"
                onClick={() => showMode('link')}
                disabled={loading}
              >
                <div className="add-item-option-icon">
                  <AddLinkIcon />
                </div>
                <div className="add-item-option-content">
                  <h3>Add from Link</h3>
                  <p>Paste a product URL, preview details, then confirm</p>
                </div>
              </button>
              <button
                className="add-item-option"
                onClick={() => showMode('batch')}
                disabled={loading}
              >
                <div className="add-item-option-icon">
                  <DescriptionIcon />
                </div>
                <div className="add-item-option-content">
                  <h3>Batch Text Input</h3>
                  <p>Paste a list of items and add multiple at once</p>
                </div>
              </button>
              <button
                className="add-item-option"
                onClick={() => showMode('manual')}
                disabled={loading}
              >
                <div className="add-item-option-icon">
                  <EditIcon />
                </div>
                <div className="add-item-option-content">
                  <h3>Add Manually</h3>
                  <p>Fill out the form to add an item with all details</p>
                </div>
              </button>
            </div>
          </>
        )}

        {mode === 'search' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <button className="add-item-modal-back" onClick={goBack}>
                <ArrowBackIcon /> Back
              </button>
              <h2>Search Products</h2>
              <button className="add-item-modal-close" onClick={requestClose}>
                <CloseIcon />
              </button>
            </div>
            <ProductSearch
              onSelectProduct={handleProductSelect}
              onClose={goBack}
            />
          </div>
        )}

        {mode === 'batch' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <button className="add-item-modal-back" onClick={goBack}>
                <ArrowBackIcon /> Back
              </button>
              <h2>Batch Text Input</h2>
              <button className="add-item-modal-close" onClick={requestClose}>
                <CloseIcon />
              </button>
            </div>
            <div className="add-item-modal-body" onChange={markUnsaved}>
              <EasyItemInputModal
                isOpen={true}
                onClose={goBack}
                onDone={closeModal}
                onItemsCreated={handleItemsCreated}
              />
            </div>
          </div>
        )}

        {mode === 'manual' && (
          <div className="add-item-modal-content">
            <div className="add-item-modal-header">
              <button className="add-item-modal-back" onClick={goBack}>
                <ArrowBackIcon /> Back
              </button>
              <h2>Add Item Manually</h2>
              <button className="add-item-modal-close" onClick={requestClose}>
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

        {mode === 'link' && (
          <AddFromLink
            onBack={goBack}
            onClose={requestClose}
            onSelectProduct={handleProductSelect}
            loading={loading}
            setLoading={setLoading}
            setLoadingMessage={setLoadingMessage}
          />
        )}
      </div>
    </div>
  );
};

export default AddItemModal;

interface AddFromLinkProps {
  onBack: () => void;
  onClose: () => void;
  /** Returns what to tell the user if the product was not added. */
  onSelectProduct: (p: ProductSearchResult) => Promise<string | null>;
  loading: boolean;
  setLoading: (b: boolean) => void;
  setLoadingMessage: (message: string) => void;
}

const AddFromLink: React.FC<AddFromLinkProps> = ({ onBack, onClose, onSelectProduct, loading, setLoading, setLoadingMessage }) => {
  const [url, setUrl] = React.useState('');
  const [product, setProduct] = React.useState<ProductSearchResult | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [addError, setAddError] = React.useState<string | null>(null);

  const handleFetch = async () => {
    setError(null);
    setAddError(null);
    setProduct(null);
    if (!url || !/^https?:\/\//i.test(url)) {
      setError('Please enter a valid URL (http/https).');
      return;
    }
    setLoadingMessage('Fetching product...');
    setLoading(true);
    try {
      const resp = await apiPost('/api/products/ingest-url', { url });
      if (!resp.ok) {
        const data = await resp.json();
        // Use the error message from the backend, which includes user-friendly messages
        throw new Error(data.error || 'Failed to scrape product');
      }
      const data = await resp.json();
      setProduct(data.product as ProductSearchResult);
    } catch (e) {
      // Display user-friendly error message
      const errorMessage = e instanceof Error ? e.message : 'Failed to scrape product';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!product) return;
    setAddError(null);
    setAddError(await onSelectProduct(product));
  };

  return (
    <div className="add-item-modal-content">
      <div className="add-item-modal-header">
        <button className="add-item-modal-back" onClick={onBack}>
          <ArrowBackIcon /> Back
        </button>
        <h2>Add from Link</h2>
        <button className="add-item-modal-close" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="add-item-modal-body">
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            type="url"
            placeholder="Paste product URL (e.g., https://everlane.com/...)"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="product-search-input"
            disabled={loading}
            style={{ flex: 1 }}
          />
          <button onClick={handleFetch} disabled={loading || !url}>Fetch</button>
        </div>
        {error && (
          <Message tone="error" className="add-from-link-error">
            <strong>Unable to fetch product:</strong>
            <div>{error}</div>
            <div>You can still add this item manually using the "Add Manually" option.</div>
          </Message>
        )}
        {addError && <Message tone="error" className="add-from-link-error">{addError}</Message>}
        {product && (
          <div className="product-search-result" style={{ marginTop: 12 }}>
            {product.imageUrl && (
              <img
                src={product.imageUrl}
                alt={product.title}
                className="product-search-result-image"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            )}
            <div className="product-search-result-content">
              <div className="product-search-result-title">
                {product.brand && <span className="product-search-result-brand">{product.brand}</span>}
                {product.title}
              </div>
              {product.description && (
                <div className="product-search-result-description">
                  {product.description.substring(0, 160)}{product.description.length > 160 ? '...' : ''}
                </div>
              )}
              {product.colors && product.colors.length > 0 && (
                <div className="product-search-result-tags">Colors: {product.colors.join(', ')}</div>
              )}
              <div style={{ marginTop: 8, display: 'flex', gap: 8, justifyContent: 'space-between', alignItems: 'center' }}>
                <a href={product.productUrl} target="_blank" rel="noreferrer">Open link</a>
                <button onClick={handleConfirm} disabled={loading}>Confirm & Add</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

