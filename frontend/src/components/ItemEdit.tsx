import React, { useEffect, useState } from 'react';
import './ItemInput.css';
import type { WardrobeItem } from '../App';
import { Button, Message, SectionHeader } from '../design-system';
import { useItemForm } from '../hooks/useItemForm';
import { useItemPhoto } from '../hooks/useItemPhoto';
import { useShopPage } from '../hooks/useShopPage';
import { toFormValues } from '../utils/itemForm';
import { isWorn } from '../utils/questionFit';
import { updateItem } from '../utils/saveItem';
import ComfortField from './ComfortField';
import ItemDescriptionFields from './ItemDescriptionFields';
import ItemNameFields from './ItemNameFields';
import ItemPhotoField from './ItemPhotoField';
import WardrobeAttributeFields from './WardrobeAttributeFields';

interface ItemEditProps {
  item: WardrobeItem;
  onItemUpdated: (item: WardrobeItem) => void;
  onCancel: () => void;
  onUnsavedChange: (hasUnsavedChanges: boolean) => void;
  apiUrl: string;
}

/** Photos kept by the server itself have an address without its name. */
const toFullUrl = (imageUrl: string, apiUrl: string) =>
  /^https?:\/\//.test(imageUrl) ? imageUrl : `${apiUrl}${imageUrl}`;

const ItemEdit: React.FC<ItemEditProps> = ({ item, onItemUpdated, onCancel, onUnsavedChange, apiUrl }) => {
  const { values, change, fillIn, hasChanges } = useItemForm(toFormValues(item));
  const photo = useItemPhoto(item.imageUrl && toFullUrl(item.imageUrl, apiUrl));
  const shopPage = useShopPage({ savedLink: item.productUrl ?? '', photo, onDetails: fillIn });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const hasUnsavedChanges = hasChanges || photo.hasChanges;

  useEffect(() => {
    onUnsavedChange(hasUnsavedChanges);
  }, [hasUnsavedChanges, onUnsavedChange]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      onItemUpdated(await updateItem(item.id, values, photo));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update item');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ItemInput">
      <div className="edit-header">
        <SectionHeader title="Edit Item" />
        <Button variant="secondary" size="medium" onClick={onCancel} disabled={loading}>
          Cancel
        </Button>
      </div>
      <form onSubmit={handleSubmit}>
        <ItemNameFields values={values} onChange={change} disabled={loading} />
        {isWorn(values) && <ComfortField values={values} onChange={change} disabled={loading} />}
        <WardrobeAttributeFields values={values} onChange={change} />
        <ItemDescriptionFields values={values} onChange={change} shopPage={shopPage} disabled={loading} />
        <ItemPhotoField photo={photo} disabled={loading || shopPage.isReading} />

        {error && <Message tone="error">{error}</Message>}

        <div className="form-actions">
          <Button type="button" variant="secondary" size="medium" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="medium"
            disabled={loading || shopPage.isReading || !values.title.trim() || !values.category}
          >
            {loading ? 'Updating...' : 'Update Item'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default ItemEdit;
