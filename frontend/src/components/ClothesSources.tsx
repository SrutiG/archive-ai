import React, { useState } from 'react';
import CollectionsOutlinedIcon from '@mui/icons-material/CollectionsOutlined';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { Button } from '../design-system';
import './TabBar.css';
import { readSources, type Source } from '../utils/findItems';
import { needsPhotoExample } from '../utils/photoExample';
import PhotoExample from './PhotoExample';

const MAX_TEXT_LENGTH = 2_000;

const TABS = ['Photos', 'Shop links', 'Type a list'] as const;

export interface OtherWaysToAdd {
  onSearchShops: () => void;
  onFillInForm: () => void;
}

interface ClothesSourcesProps extends OtherWaysToAdd {
  onFind: (sources: Source[]) => void;
  onTyping: (isTyping: boolean) => void;
  children: React.ReactNode;
}

/** Where to find the user's clothes: photos, shop links or a typed list. */
const ClothesSources: React.FC<ClothesSourcesProps> = ({ onFind, onTyping, onSearchShops, onFillInForm, children }) => {
  const [openTab, setOpenTab] = useState<(typeof TABS)[number]>('Photos');
  const [links, setLinks] = useState('');
  const [list, setList] = useState('');
  const [showsExample] = useState(needsPhotoExample);
  // What was typed under another tab is read too, so that nothing gets lost
  const sources = [...readSources(links), ...readSources(list)];

  const typeLinks = (typed: string) => {
    setLinks(typed);
    onTyping((typed + list).trim() !== '');
  };

  const typeList = (typed: string) => {
    setList(typed);
    onTyping((links + typed).trim() !== '');
  };

  const findButton = (
    <Button onClick={() => onFind(sources)} disabled={sources.length === 0}>
      Find my pieces
    </Button>
  );

  return (
    <div className="AddClothes">
      <div className="TabBar" role="group" aria-label="How to add clothes">
        {TABS.map(tab => (
          <button key={tab} type="button" aria-pressed={tab === openTab} onClick={() => setOpenTab(tab)}>
            {tab}
          </button>
        ))}
      </div>
      <div className="AddClothes__tabs">
        <div hidden={openTab !== 'Photos'}>
          {showsExample && (
            <>
              <div className="AddClothes__lead">
                <h3>One photo, many pieces</h3>
                <p>Lay clothes on a bed or snap a rail. We&apos;ll find each one.</p>
              </div>
              <PhotoExample />
            </>
          )}
          <PhotoButtons
            isCompact={showsExample}
            onChoose={photos => onFind([...photos.map(photo => ({ kind: 'photo' as const, photo })), ...sources])}
          />
          {!showsExample && <p>One photo can hold several pieces, like a rail or clothes laid on a bed.</p>}
        </div>
        <div hidden={openTab !== 'Shop links'}>
          <SourceText
            label="Paste one link or several"
            placeholder="https://www.everlane.com/products/..."
            value={links}
            onType={typeLinks}
          />
          <p>We take the photo, brand and materials from the shop's page.</p>
          {findButton}
          <button type="button" className="AddClothes__link" onClick={onSearchShops}>No link? Search shops</button>
        </div>
        <div hidden={openTab !== 'Type a list'}>
          <SourceText
            label="One piece on each line"
            placeholder={'Black ankle boots, Everlane\nCream cable cardigan\nWhite linen shirt'}
            value={list}
            onType={typeList}
          />
          <p>Add the brand if you know it, so we can look for the photo.</p>
          {findButton}
        </div>
      </div>
      <div className="AddClothes__others">
        <p>You check every piece before it is added.</p>
        {children}
        <button type="button" className="AddClothes__link" onClick={onFillInForm}>Fill in a form instead</button>
      </div>
    </div>
  );
};

interface PhotoButtonsProps {
  /** Leaves room for the example above the buttons. */
  isCompact: boolean;
  onChoose: (photos: File[]) => void;
}

const PhotoButtons: React.FC<PhotoButtonsProps> = ({ isCompact, onChoose }) => {
  const choose = (event: React.ChangeEvent<HTMLInputElement>) => {
    const photos = [...(event.target.files ?? [])];
    if (photos.length > 0) {
      onChoose(photos);
    }
  };

  return (
    <div className={isCompact ? 'AddClothes__photos AddClothes__photos--compact' : 'AddClothes__photos'}>
      <label className="AddClothes__take">
        <input type="file" accept="image/*" capture="environment" onChange={choose} />
        <PhotoCameraOutlinedIcon />
        Take a photo
      </label>
      <label>
        <input type="file" accept="image/*" multiple onChange={choose} />
        <CollectionsOutlinedIcon />
        Choose photos
      </label>
    </div>
  );
};

interface SourceTextProps {
  label: string;
  placeholder: string;
  value: string;
  onType: (typed: string) => void;
}

const SourceText: React.FC<SourceTextProps> = ({ label, placeholder, value, onType }) => (
  <label className="AddClothes__list">
    {label}
    <textarea
      value={value}
      onChange={event => onType(event.target.value)}
      maxLength={MAX_TEXT_LENGTH}
      rows={4}
      placeholder={placeholder}
    />
  </label>
);

export default ClothesSources;
