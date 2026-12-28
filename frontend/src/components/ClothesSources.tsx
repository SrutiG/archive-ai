import React, { useState } from 'react';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { Button } from '../design-system';
import { readSources, type Source } from '../utils/findItems';

const MAX_TEXT_LENGTH = 2_000;

interface ClothesSourcesProps {
  onFind: (sources: Source[]) => void;
  onTyping: (isTyping: boolean) => void;
  children: React.ReactNode;
}

/** Where to find the user's clothes: photos, shop links or a typed list. */
const ClothesSources: React.FC<ClothesSourcesProps> = ({ onFind, onTyping, children }) => {
  const [text, setText] = useState('');
  const sources = readSources(text);

  const type = (typed: string) => {
    setText(typed);
    onTyping(typed.trim() !== '');
  };

  const choosePhotos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const photos = [...(event.target.files ?? [])];
    if (photos.length > 0) {
      // A list that was already typed is read along with the photos
      onFind([...photos.map(photo => ({ kind: 'photo' as const, photo })), ...sources]);
    }
  };

  return (
    <div className="AddClothes">
      <h3>Show us what you own</h3>
      <p>Photos, links or a list. Add one piece or thirty, and we'll fill in the details.</p>
      <div className="AddClothes__photos">
        <label className="AddClothes__take">
          <input type="file" accept="image/*" capture="environment" onChange={choosePhotos} />
          <PhotoCameraOutlinedIcon />
          Take a photo
        </label>
        <label>
          <input type="file" accept="image/*" multiple onChange={choosePhotos} />
          <CollectionsOutlinedIcon />
          Choose photos
        </label>
      </div>
      <p>One photo can hold several pieces, like a rail or clothes on a bed.</p>
      <label className="AddClothes__list">
        Or type a list, or paste links
        <textarea
          value={text}
          onChange={event => type(event.target.value)}
          maxLength={MAX_TEXT_LENGTH}
          rows={4}
          placeholder="Cream cable cardigan, white linen shirt, black tee, tan trench from Everlane, black ankle boots"
        />
      </label>
      <Button onClick={() => onFind(sources)} disabled={sources.length === 0}>
        Find my pieces
      </Button>
      <div className="AddClothes__others">{children}</div>
    </div>
  );
};

export default ClothesSources;
