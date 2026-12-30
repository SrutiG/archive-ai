import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { apiDelete } from '../utils/api';
import DialogWindow from './DialogWindow';
import ItemEdit from './ItemEdit';
import { reportFailure } from '../utils/errorReports';

interface ItemDialogProps {
  item: WardrobeItem;
  onItemUpdated: (item: WardrobeItem) => void;
  onItemDeleted: (id: string) => void;
  onClose: () => void;
  apiUrl: string;
}

/** Opens one item over the wardrobe, so that the list keeps its place behind it. */
const ItemDialog: React.FC<ItemDialogProps> = ({ item, onItemUpdated, onItemDeleted, onClose, apiUrl }) => {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const requestClose = () => {
    if (!hasUnsavedChanges || window.confirm('Discard your changes to this item?')) {
      onClose();
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this item?')) return;

    setDeleting(true);
    setDeleteFailed(false);
    try {
      const response = await apiDelete(`/api/items/${item.id}`);
      if (!response.ok) {
        throw new Error(`Deleting the item failed with status ${response.status}`);
      }
      onClose();
      onItemDeleted(item.id);
    } catch (error) {
      reportFailure('Could not delete an item', error);
      setDeleteFailed(true);
      setDeleting(false);
    }
  };

  return (
    <DialogWindow title="Edit item" label={`Edit ${item.title}`} onRequestClose={requestClose}>
      <ItemEdit
        item={item}
        onItemUpdated={updated => {
          onItemUpdated(updated);
          onClose();
        }}
        onCancel={requestClose}
        onUnsavedChange={setHasUnsavedChanges}
        apiUrl={apiUrl}
      >
        {deleteFailed && <Message tone="error" inline>We couldn't delete this item. Please try again.</Message>}
        <Button
          type="button"
          variant="link"
          className="DialogWindow__delete"
          onClick={handleDelete}
          disabled={deleting}
          aria-label="Delete item"
        >
          {deleting ? 'Deleting...' : 'Delete'}
        </Button>
      </ItemEdit>
    </DialogWindow>
  );
};

export default ItemDialog;
