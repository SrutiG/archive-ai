import React from 'react';
import type { useFoundItems } from '../hooks/useFoundItems';
import type { FoundItem } from '../utils/findItems';
import ShopVersions from './ShopVersions';

interface FoundItemPhotoProps {
  item: FoundItem;
  found: ReturnType<typeof useFoundItems>;
  areNoneTheirs: boolean;
  onBack: () => void;
}

/** Finds a photo for one found item, and then goes back to the list. */
const FoundItemPhoto: React.FC<FoundItemPhotoProps> = ({ item, found, areNoneTheirs, onBack }) => (
  <div className="AddClothes">
    <button type="button" className="AddClothes__link" onClick={onBack}>Back to all pieces</button>
    <ShopVersions
      piece={item.values}
      areNoneTheirs={areNoneTheirs}
      onBrand={brand => found.replace({ ...item, values: { ...item.values, brand } })}
      onChoose={version => found.fillIn(item.key, version).then(onBack)}
      onPhoto={async photo => {
        found.replace({ ...item, photo, photoUrl: URL.createObjectURL(photo) });
        onBack();
      }}
    />
  </div>
);

export default FoundItemPhoto;
