import React, { useEffect, useState } from 'react';
import './ItemInput.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { useItemForm } from '../hooks/useItemForm';
import { useItemPhoto } from '../hooks/useItemPhoto';
import { useShopPage } from '../hooks/useShopPage';
import { EMPTY_ITEM } from '../utils/itemForm';
import { addItem } from '../utils/saveItem';
import ItemDescriptionFields from './ItemDescriptionFields';
import ItemNameFields from './ItemNameFields';
import ItemPhotoField from './ItemPhotoField';
import WardrobeAttributeFields from './WardrobeAttributeFields';

interface ItemInputProps {
  onItemAdded: (item: WardrobeItem, aiWarning?: string) => void;
  onUnsavedChange: (hasUnsavedChanges: boolean) => void;
  loading: boolean;
  setLoading: (loading: boolean) => void;
}

const ItemInput: React.FC<ItemInputProps> = ({ onItemAdded, onUnsavedChange, loading, setLoading }) => {
  const { values, change, fillIn, hasChanges } = useItemForm(EMPTY_ITEM);
  const photo = useItemPhoto();
  const shopPage = useShopPage({ savedLink: '', photo, onDetails: fillIn });
  const [error, setError] = useState<string | null>(null);
  const hasUnsavedChanges = hasChanges || photo.hasChanges;

  useEffect(() => {
    onUnsavedChange(hasUnsavedChanges);
  }, [hasUnsavedChanges, onUnsavedChange]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { aiWarning, ...item } = await addItem(values, photo);
      onItemAdded(item, aiWarning);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ItemInput">
      <form onSubmit={handleSubmit}>
        <ItemNameFields values={values} onChange={change} disabled={loading} />
        <ItemDescriptionFields values={values} onChange={change} shopPage={shopPage} disabled={loading} />
        <ItemPhotoField photo={photo} disabled={loading || shopPage.isReading} />
        <WardrobeAttributeFields values={values} onChange={change} />

        <div className="DialogWindow__actions">
          {error && <Message tone="error" inline>{error}</Message>}
          <Button
            type="submit"
            variant="primary"
            size="medium"
            disabled={loading || shopPage.isReading || !values.title.trim() || !values.category}
          >
            {loading ? 'Adding...' : 'Add Item'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ItemInput;
