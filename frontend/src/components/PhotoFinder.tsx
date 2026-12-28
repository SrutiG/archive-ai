import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { changeItem } from '../utils/saveItem';
import { describePiece, savePhoto, saveVersion } from '../utils/shopVersions';
import './AddClothes.css';
import QuizDialog, { QuizProgress } from './QuizDialog';
import ShopVersions from './ShopVersions';

const lacksPhoto = ({ imageUrl }: WardrobeItem) => !imageUrl?.startsWith('http');

interface PhotoFinderProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
}

/** Goes through the pieces without a photo, newest first, and offers photos from shops. */
const PhotoFinder: React.FC<PhotoFinderProps> = ({ items, onItemUpdated }) => {
  // Kept from the start, so that saving a photo does not shift the pieces still to come
  const [queue, setQueue] = useState<string[] | null>(null);
  const [position, setPosition] = useState(0);
  const withoutPhoto = items.filter(lacksPhoto).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const current = items.find(({ id }) => id === queue?.[position]);
  const next = items.find(({ id }) => id === queue?.[position + 1]);
  // Searched for while the user looks at this one, so that they do not have to wait
  useShopVersions({ description: next ? describePiece(next) : '', enabled: Boolean(next?.brand) });

  const start = () => {
    setQueue(withoutPhoto.map(({ id }) => id));
    setPosition(0);
  };
  const goOn = () => setPosition(position + 1);
  const save = async (saving: Promise<WardrobeItem>) => {
    onItemUpdated(await saving);
    goOn();
  };

  if (withoutPhoto.length === 0 && !current) {
    return null;
  }

  return (
    <div className="PhotoFinder">
      <Button variant="secondary" onClick={start}>
        Find photos of {withoutPhoto.length === 1 ? '1 piece' : `${withoutPhoto.length} pieces`}
      </Button>
      {queue && current && (
        <QuizDialog label="Find photos" onClose={() => setQueue(null)}>
          <QuizProgress step={position + 1} total={queue.length} />
          <div className="AddClothes">
            <ShopVersions
              key={current.id}
              piece={current}
              onBrand={async brand => {
                await changeItem(current.id, { brand });
                onItemUpdated({ ...current, brand });
              }}
              onChoose={version => save(saveVersion(current.id, version))}
              onPhoto={photo => save(savePhoto(current.id, photo))}
            />
            <button type="button" className="AddClothes__link" onClick={goOn}>Skip this one</button>
          </div>
        </QuizDialog>
      )}
    </div>
  );
};

export default PhotoFinder;
