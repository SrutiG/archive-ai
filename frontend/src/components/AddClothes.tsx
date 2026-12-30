import React, { useEffect, useState } from 'react';
import type { WardrobeItem } from '../App';
import { useFoundItems } from '../hooks/useFoundItems';
import type { Source } from '../utils/findItems';
import { retirePhotoExample } from '../utils/photoExample';
import './AddClothes.css';
import ClothesSources, { type OtherWaysToAdd } from './ClothesSources';
import ClothesAdded from './ClothesAdded';
import FoundItemDetails from './FoundItemDetails';
import FoundItemPhoto from './FoundItemPhoto';
import FoundItemList from './FoundItemList';

/** What is open for one piece. The last is for when none of the photos in the list was theirs. */
type OpenStep = 'details' | 'photo' | 'other photo';

interface AddClothesProps extends OtherWaysToAdd {
  /** The titles in the user's wardrobe, to point out what they may be adding twice. */
  ownedTitles: string[];
  onItemsAdded: (items: WardrobeItem[]) => void;
  onItemUpdated: (item: WardrobeItem) => void;
  onDone: () => void;
  onUnsavedChange: (hasUnsaved: boolean) => void;
  apiUrl: string;
}

/** Finds clothes in photos, links and lists, lets the user check and add them, and asks one question about them all. */
const AddClothes: React.FC<AddClothesProps> = ({ ownedTitles, onItemsAdded, onItemUpdated, onDone, onUnsavedChange, apiUrl, ...otherWays }) => {
  const found = useFoundItems();
  const [isListOpen, setIsListOpen] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [addedItems, setAddedItems] = useState<WardrobeItem[]>([]);
  const [openStep, setOpenStep] = useState<OpenStep>('details');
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
    const hasPhotos = found.items.some(({ photo }) => photo);
    const added = await found.addAll();
    if (added.length === 0) return;
    if (hasPhotos) retirePhotoExample();
    onItemsAdded(added);
    setAddedItems(current => [...current, ...added]);
  };

  const open = (key: string, step: OpenStep) => {
    setOpenKey(key);
    setOpenStep(step);
  };

  const closeItem = () => setOpenKey(null);

  const startAgain = () => {
    setAddedItems([]);
    setIsListOpen(false);
  };

  // Pieces that failed to add stay in the list, and come before the question
  if (addedItems.length > 0 && !hasFound) {
    return <ClothesAdded items={addedItems} onItemUpdated={onItemUpdated} onAddMore={startAgain} onDone={onDone} apiUrl={apiUrl} />;
  }

  if (openItem && openStep !== 'details') {
    return <FoundItemPhoto item={openItem} found={found} areNoneTheirs={openStep === 'other photo'} onBack={closeItem} />;
  }

  if (openItem) {
    return (
      <FoundItemDetails
        item={openItem}
        onSave={values => {
          found.replace({ ...openItem, values, isMaterialGuessed: false });
          closeItem();
        }}
        onRemove={() => found.remove(openItem.key)}
        onBack={closeItem}
      />
    );
  }

  if (isListOpen) {
    return (
      <FoundItemList
        found={found}
        ownedTitles={ownedTitles}
        onOpen={key => open(key, 'details')}
        onFindPhoto={key => open(key, 'photo')}
        onNoneTheirs={key => open(key, 'other photo')}
        onAddMore={() => setIsListOpen(false)}
        onAddAll={addAll}
      />
    );
  }

  return (
    <ClothesSources onFind={find} onTyping={isTyping => onUnsavedChange(isTyping || hasFound)} {...otherWays}>
      {hasFound && (
        <button type="button" className="AddClothes__link" onClick={() => setIsListOpen(true)}>
          Back to the pieces we found
        </button>
      )}
    </ClothesSources>
  );
};

export default AddClothes;
