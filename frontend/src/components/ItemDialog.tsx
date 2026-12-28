import React, { useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import './ItemDialog.css';
import type { WardrobeItem } from '../App';
import { Button, Heading, Message } from '../design-system';
import { apiDelete } from '../utils/api';
import ItemEdit from './ItemEdit';
import ModalDialog from './ModalDialog';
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
    <ModalDialog label={`Edit ${item.title}`} className="ItemDialog" onRequestClose={requestClose}>
      <div className="ItemDialog__window">
        <header className="ItemDialog__header">
          <Heading level={2}>Edit item</Heading>
          <button type="button" className="ItemDialog__close" onClick={requestClose} aria-label="Close">
            <CloseIcon />
          </button>
        </header>
        <div className="ItemDialog__content">
          <ItemEdit
            item={item}
            onItemUpdated={updated => {
              onItemUpdated(updated);
              onClose();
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
        </div>
      </div>
    </ModalDialog>
  );
};

export default ItemDialog;
