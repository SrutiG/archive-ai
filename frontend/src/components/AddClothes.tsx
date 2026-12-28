import React, { useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { useFoundItems } from '../hooks/useFoundItems';
import type { Source } from '../utils/findItems';
import './AddClothes.css';
import ClothesSources from './ClothesSources';
import FoundItemDetails from './FoundItemDetails';
import FoundItemList from './FoundItemList';

interface AddClothesProps {
  /** The titles in the user's wardrobe, to point out what they may be adding twice. */
  ownedTitles: string[];
  onItemsAdded: (items: WardrobeItem[]) => void;
  onDone: () => void;
  onUnsavedChange: (hasUnsaved: boolean) => void;
  /** Other ways to add an item, shown under the first screen. */
  children: React.ReactNode;
}

/** Finds clothes in photos, links and lists, and lets the user check them before they are added. */
const AddClothes: React.FC<AddClothesProps> = ({ ownedTitles, onItemsAdded, onDone, onUnsavedChange, children }) => {
  const found = useFoundItems();
  const [isListOpen, setIsListOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openItem = found.items.find(({ key }) => key === openKey);
  const hasFound = found.items.length > 0 || found.readingCount > 0;

  useEffect(() => {
    onUnsavedChange(hasFound);
  }, [hasFound, onUnsavedChange]);

  const find = (sources: Source[]) => {
    setIsListOpen(true);
    void found.find(sources);
  };

  const addAll = async () => {
    const added = await found.addAll();
    if (added.length === 0) return;
    onItemsAdded(added);
    if (added.length === found.items.length) onDone();
  };

  if (openItem) {
    return (
      <FoundItemDetails
        item={openItem}
        onSave={values => {
          found.change(openItem.key, values);
          setOpenKey(null);
        }}
        onRemove={() => found.remove(openItem.key)}
        onBack={() => setOpenKey(null)}
      />
    );
  }

  if (isListOpen) {
    return (
      <FoundItemList
        found={found}
        ownedTitles={ownedTitles}
        onOpen={setOpenKey}
        onAddMore={() => setIsListOpen(false)}
        onAddAll={addAll}
      />
    );
  }

  return (
    <ClothesSources onFind={find} onTyping={isTyping => onUnsavedChange(isTyping || hasFound)}>
      {hasFound && (
        <button type="button" className="AddClothes__link" onClick={() => setIsListOpen(true)}>
          Back to the pieces we found
        </button>
      )}
      {children}
    </ClothesSources>
  );
};

export default AddClothes;
