import React, { useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { useFoundItems } from '../hooks/useFoundItems';
import type { Source } from '../utils/findItems';
import './AddClothes.css';
import ClothesSources from './ClothesSources';
import ClothesAdded from './ClothesAdded';
import FoundItemDetails from './FoundItemDetails';
import FoundItemList from './FoundItemList';
import ShopVersions from './ShopVersions';

interface AddClothesProps {
  /** The titles in the user's wardrobe, to point out what they may be adding twice. */
  ownedTitles: string[];
  onItemsAdded: (items: WardrobeItem[]) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  onDone: () => void;
  onUnsavedChange: (hasUnsaved: boolean) => void;
  apiUrl: string;
  /** Other ways to add an item, shown under the first screen. */
  children: React.ReactNode;
}

/** Finds clothes in photos, links and lists, lets the user check and add them, and asks one question about them all. */
const AddClothes: React.FC<AddClothesProps> = ({ ownedTitles, onItemsAdded, onItemUpdated, onDone, onUnsavedChange, apiUrl, children }) => {
  const found = useFoundItems();
  const [isListOpen, setIsListOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [addedItems, setAddedItems] = useState<WardrobeItem[]>([]);
  const [isFindingPhoto, setIsFindingPhoto] = useState(false);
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
    setAddedItems(current => [...current, ...added]);
  };

  const open = (key: string, forPhoto: boolean) => {
    setOpenKey(key);
    setIsFindingPhoto(forPhoto);
  };

  const startAgain = () => {
    setAddedItems([]);
    setIsListOpen(false);
  };

  // Pieces that failed to add stay in the list, and come before the question
  if (addedItems.length > 0 && !hasFound) {
    return <ClothesAdded items={addedItems} onItemUpdated={onItemUpdated} onAddMore={startAgain} onDone={onDone} apiUrl={apiUrl} />;
  }

  if (openItem && isFindingPhoto) {
    return (
      <ShopVersions
        item={openItem}
        onChange={changed => {
          found.replace(changed);
          setOpenKey(null);
        }}
        onBack={() => setOpenKey(null)}
      />
    );
  }

  if (openItem) {
    return (
      <FoundItemDetails
        item={openItem}
        onSave={values => {
          found.replace({ ...openItem, values, isMaterialGuessed: false });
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
        onOpen={key => open(key, false)}
        onFindPhoto={key => open(key, true)}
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
