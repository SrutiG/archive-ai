import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { useItemsWithoutPhoto } from '../hooks/useItemsWithoutPhoto';
import { useShopVersions } from '../hooks/useShopVersions';
import { describeFilled, listFilled } from '../utils/filledDetails';
import { changeItem } from '../utils/saveItem';
import { describePiece, savePhoto, saveVersion } from '../utils/shopVersions';
import './AddClothes.css';
import QuizDialog, { QuizProgress } from './QuizDialog';
import ShopVersions from './ShopVersions';

interface PhotoFinderProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
}

/** Goes through the pieces without a photo, newest first, and offers photos from shops. */
const PhotoFinder: React.FC<PhotoFinderProps> = ({ items, onItemUpdated }) => {
  // Kept from the start, so that saving a photo does not shift the pieces still to come
  const [queue, setQueue] = useState<string[] | null>(null);
  const [position, setPosition] = useState(0);
  const [filledText, setFilledText] = useState<string | null>(null);
  const withoutPhoto = useItemsWithoutPhoto(items).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const current = items.find(({ id }) => id === queue?.[position]);
  const next = items.find(({ id }) => id === queue?.[position + 1]);
  // Searched for while the user looks at this one, so that they do not have to wait
  useShopVersions({ description: next ? describePiece(next) : '', enabled: Boolean(next?.brand) });

  const start = () => {
    setQueue(withoutPhoto.map(({ id }) => id));
    setPosition(0);
    setFilledText(null);
  };
  const goOn = () => setPosition(position + 1);
  const skip = () => {
    setFilledText(null);
    goOn();
  };
  const save = async (before: WardrobeItem, saving: Promise<WardrobeItem>) => {
    const after = await saving;
    onItemUpdated(after);
    // A photo that no longer opened counts as none
    setFilledText(describeFilled(listFilled({ ...before, imageUrl: '' }, after), after.title));
    goOn();
  };
  const filledMessage = filledText && <Message tone="success" inline>{filledText}</Message>;

  if (withoutPhoto.length === 0 && !current) {
    return filledMessage && <div className="PhotoFinder">{filledMessage}</div>;
  }

  return (
    <div className="PhotoFinder">
      <Button variant="secondary" onClick={start}>
        Find photos of {withoutPhoto.length === 1 ? '1 piece' : `${withoutPhoto.length} pieces`}
      </Button>
      {!current && <p>We look for the real thing in shops, to replace the example photos.</p>}
      {!current && filledMessage}
      {queue && current && (
        <QuizDialog label="Find photos" step={position} onClose={() => setQueue(null)}>
          <QuizProgress step={position + 1} total={queue.length} />
          {filledMessage}
          <div className="AddClothes">
            <ShopVersions
              key={current.id}
              piece={current}
              onBrand={async brand => {
                await changeItem(current.id, { brand });
                onItemUpdated({ ...current, brand });
              }}
              onChoose={version => save(current, saveVersion(current.id, version))}
              onPhoto={photo => save(current, savePhoto(current.id, photo))}
            />
          </div>
          <div className="missing-fields-quiz-actions">
            <button type="button" className="PhotoFinder__skip" onClick={skip}>Skip this one</button>
          </div>
        </QuizDialog>
      )}
    </div>
  );
};

export default PhotoFinder;
