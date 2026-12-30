import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import { useItemsWithoutPhoto } from '../hooks/useItemsWithoutPhoto';
import './PhotoFinder.css';
import PhotoRound from './PhotoRound';

interface PhotoFinderProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
}

/** Goes through the pieces without a photo, newest first. */
const PhotoFinder: React.FC<PhotoFinderProps> = ({ items, onItemUpdated }) => {
  const [queue, setQueue] = useState<string[] | null>(null);
  const withoutPhoto = useItemsWithoutPhoto(items).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (withoutPhoto.length === 0 && !queue) {
    return null;
  }

  return (
    <div className="PhotoFinder">
      <Button variant="secondary" onClick={() => setQueue(withoutPhoto.map(({ id }) => id))}>
        Find photos of {withoutPhoto.length === 1 ? '1 piece' : `${withoutPhoto.length} pieces`}
      </Button>
      <p>We look for the real thing in shops, to replace the example photos.</p>
      {queue && (
        <PhotoRound
          queue={queue}
          items={items}
          isWithoutPhoto={id => withoutPhoto.some(item => item.id === id)}
          onItemUpdated={onItemUpdated}
          onClose={() => setQueue(null)}
        />
      )}
    </div>
  );
};

export default PhotoFinder;
