import React, { useEffect, useRef, useState } from 'react';
import './ItemDialog.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { apiDelete } from '../utils/api';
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
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  useEffect(() => {
    if (!dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, []);

  // Closing the element itself, rather than only unmounting it, returns focus to the item's card
  const close = () => dialogRef.current?.close();

  const requestClose = () => {
    if (!hasUnsavedChanges || window.confirm('Discard your changes to this item?')) {
      close();
    }
  };

  const handleCancel = (event: React.SyntheticEvent<HTMLDialogElement>) => {
    // The photo picker sends this event too, when it is closed without choosing a file
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    requestClose();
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
      close();
      onItemDeleted(item.id);
    } catch (error) {
      reportFailure('Could not delete an item', error);
      setDeleteFailed(true);
      setDeleting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="ItemDialog"
      aria-label={`Edit ${item.title}`}
      onCancel={handleCancel}
      onClose={onClose}
    >
      <ItemEdit
        item={item}
        onItemUpdated={updated => {
          onItemUpdated(updated);
          close();
        }}
        onCancel={requestClose}
        onUnsavedChange={setHasUnsavedChanges}
        apiUrl={apiUrl}
      />
      <div className="ItemDialog__delete">
        {deleteFailed && <Message tone="error" inline className="ItemDialog__delete-error">We couldn't delete this item. Please try again.</Message>}
        <Button type="button" variant="secondary" onClick={handleDelete} disabled={deleting}>
          {deleting ? 'Deleting...' : 'Delete item'}
        </Button>
      </div>
    </dialog>
  );
};

export default ItemDialog;
