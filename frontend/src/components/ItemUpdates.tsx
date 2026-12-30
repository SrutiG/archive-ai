import React, { useState } from 'react';
import './ItemUpdates.css';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { useItemUpdates } from '../hooks/useItemUpdates';
import { describeDetailChanges, toItemChange, type ItemUpdate } from '../utils/itemUpdate';
import { changeItem } from '../utils/saveItem';
import StockPhotoImage from './StockPhotoImage';

interface ItemUpdatesProps {
  /** A dislike that has a reason. */
  dislikeId: string;
  /** Whether it was disliked just now. */
  isNew: boolean;
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
  apiUrl: string;
}

/** Offers to remember what a dislike says about a piece, so that later outfits get it right. */
const ItemUpdates: React.FC<ItemUpdatesProps> = ({ dislikeId, isNew, items, onItemUpdated, apiUrl }) => {
  const { updates, isLoading, isError, drop } = useItemUpdates(dislikeId, isNew);
  const [savedTitles, setSavedTitles] = useState<string[]>([]);

  const save = async (update: ItemUpdate, item: WardrobeItem) => {
    const change = toItemChange(update, item);
    await changeItem(item.id, change);
    onItemUpdated({ ...item, ...change });
    setSavedTitles(titles => [...titles, item.title]);
    drop(item.id);
  };

  return (
    <div className="ItemUpdates">
      <div role="status">
        {isLoading && 'Checking what this says about your pieces...'}
        {isError && "We couldn't check what this says about your pieces."}
      </div>
      {savedTitles.map(title => (
        <Message key={title} tone="success" inline>Saved to {title}.</Message>
      ))}
      {updates.map(update => {
        const item = items.find(({ id }) => id === update.itemId);
        return item && (
          <ItemUpdateOffer
            key={item.id}
            update={update}
            item={item}
            onSave={() => save(update, item)}
            onSkip={() => drop(item.id)}
            apiUrl={apiUrl}
          />
        );
      })}
    </div>
  );
};

interface ItemUpdateOfferProps {
  update: ItemUpdate;
  item: WardrobeItem;
  /** Throws an error whose message can be shown. */
  onSave: () => Promise<void>;
  onSkip: () => void;
  apiUrl: string;
}

const ItemUpdateOffer: React.FC<ItemUpdateOfferProps> = ({ update, item, onSave, onSkip, apiUrl }) => {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSave();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Failed to update item');
      setIsSaving(false);
    }
  };

  return (
    <section className="ItemUpdateOffer" aria-label={`Update ${item.title}`}>
      <div className="ItemUpdateOffer__photo">
        <StockPhotoImage item={item} apiUrl={apiUrl} alt="" exampleLabel="Example" />
      </div>
      <div className="ItemUpdateOffer__text">
        <h4 className="ds-label">Remember this about your {item.title}?</h4>
        {update.note && <p>{update.note}</p>}
        {describeDetailChanges(update, item).map(change => <p key={change}>{change}</p>)}
      </div>
      <div className="ItemUpdateOffer__actions">
        <Button size="small" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</Button>
        <Button size="small" variant="secondary" onClick={onSkip} disabled={isSaving}>Skip</Button>
      </div>
      {error && <Message tone="error" inline>{error}</Message>}
    </section>
  );
};

export default ItemUpdates;
