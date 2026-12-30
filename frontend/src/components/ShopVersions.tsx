import React, { useRef, useState } from 'react';
import { Button, Heading, Message } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { reportFailure } from '../utils/errorReports';
import { preparePhoto } from '../utils/preparePhoto';
import { describePiece, type ShopVersion } from '../utils/shopVersions';
import PhotoTile from './PhotoTile';
import './ShopVersions.css';

/** Each says enough to search with. "Different color" would not. */
const DIFFERENCES = ['Shorter', 'Longer', 'More cropped'];
/** The server takes no more. */
const MAX_LENGTH = 300;

interface SearchBoxProps {
  label: string;
  placeholder: string;
  /** Searched for with one tap. */
  suggestions?: string[];
  onSearch: (text: string) => void;
}

const SearchBox: React.FC<SearchBoxProps> = ({ label, placeholder, suggestions = [], onSearch }) => {
  const [text, setText] = useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    onSearch(text.trim());
  };

  return (
    <form onSubmit={submit}>
      <label className="ds-label" htmlFor="shop-search">{label}</label>
      {suggestions.length > 0 && (
        <div className="ShopVersions__suggestions">
          {suggestions.map(suggestion => (
            <button key={suggestion} type="button" onClick={() => onSearch(suggestion)}>{suggestion}</button>
          ))}
        </div>
      )}
      <div className="ShopVersions__search">
        <input
          id="shop-search"
          type="text"
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder={placeholder}
          maxLength={MAX_LENGTH}
        />
        <Button type="submit" variant="secondary" disabled={text.trim() === ''}>Search shops</Button>
      </div>
    </form>
  );
};

interface OwnPhotoButtonProps {
  look: 'primary' | 'secondary' | 'link';
  onPhoto: (photo: File) => void;
  disabled: boolean;
}

const OwnPhotoButton: React.FC<OwnPhotoButtonProps> = ({ look, onPhoto, disabled }) => {
  const input = useRef<HTMLInputElement>(null);

  const usePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const original = event.target.files?.[0];
    if (original) onPhoto(original);
  };

  return (
    <div>
      <Button variant={look} onClick={() => input.current?.click()} disabled={disabled}>Use my own photo</Button>
      <input ref={input} type="file" accept="image/*" aria-label="Use my own photo" onChange={usePhoto} hidden />
    </div>
  );
};

const PhotosHeader: React.FC<{ title: string; ownPhoto: React.ReactNode }> = ({ title, ownPhoto }) => (
  <div className="ShopVersions__header">
    <h4 className="ds-label">{title}</h4>
    {ownPhoto}
  </div>
);

/** Empty tiles where the photos will be. */
const Searching: React.FC<{ title: string; ownPhoto: React.ReactNode }> = ({ title, ownPhoto }) => (
  <div>
    <PhotosHeader title="Looking in shops" ownPhoto={ownPhoto} />
    <div className="PhotoTiles" aria-hidden="true">
      {[1, 2, 3].map(tile => <span key={tile} className="PhotoTile__photo" />)}
    </div>
    <p role="status">Looking for your {title}. This takes about ten seconds.</p>
  </div>
);

/** Leaves out the brand in front, which the user already knows, to make room for what tells listings apart. */
const withoutBrand = (title: string, brand: string) =>
  title.toLowerCase().startsWith(`${brand.toLowerCase()} `) ? title.slice(brand.length + 1) : title;

interface VersionChoiceProps {
  question: string;
  versions: ShopVersion[];
  brand: string;
  ownPhoto: React.ReactNode;
  onChoose: (version: ShopVersion) => void;
  onNone: () => void;
  disabled: boolean;
}

const VersionChoice: React.FC<VersionChoiceProps> = ({ question, versions, brand, ownPhoto, onChoose, onNone, disabled }) => (
  <div>
    <PhotosHeader title={question} ownPhoto={ownPhoto} />
    <ul className="PhotoTiles">
      {versions.map(version => (
        <PhotoTile
          key={version.imageUrl}
          title={version.title}
          shortTitle={withoutBrand(version.title, brand)}
          imageUrl={version.imageUrl}
          onClick={() => onChoose(version)}
          disabled={disabled}
        />
      ))}
    </ul>
    <Button variant="secondary" className="ShopVersions__none" onClick={onNone} disabled={disabled}>None of these</Button>
  </div>
);

function usePhotoSaving() {
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const save = async (saving: Promise<unknown>) => {
    setIsSaving(true);
    setSaveFailed(false);
    try {
      await saving;
    } catch (error) {
      reportFailure('Could not use a photo for a piece', error);
      setSaveFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  return { save, isSaving, saveFailed };
}

interface ShopVersionsProps {
  piece: { title: string; brand?: string };
  /** The piece has a photo already. */
  isReplacing?: boolean;
  /** The user saw the first photos somewhere else, and said that none is theirs. */
  areNoneTheirs?: boolean;
  onBrand: (brand: string) => void;
  /** Resolves once the listing has filled in the piece. */
  onChoose: (version: ShopVersion) => Promise<unknown>;
  onPhoto: (photo: File) => Promise<unknown>;
}

/** Finds a photo of one piece: from a shop's listing that the user recognizes, or one they take. Asks one thing at a time. */
const ShopVersions: React.FC<ShopVersionsProps> = props => {
  const { piece, isReplacing = false, areNoneTheirs = false, onBrand, onChoose, onPhoto } = props;
  const { title, brand } = piece;
  const [difference, setDifference] = useState('');
  const [isDescribing, setIsDescribing] = useState(areNoneTheirs);
  // Without a brand, "white linen shirt" could be from anywhere
  const { versions = [], isSearching, searchFailed } = useShopVersions({
    description: describePiece(piece),
    difference,
    enabled: Boolean(brand),
  });
  const { save, isSaving, saveFailed } = usePhotoSaving();

  const searchAgain = (text: string) => {
    setDifference(text);
    setIsDescribing(false);
  };
  const showPhotosAgain = () => {
    setIsDescribing(false);
    // A search that found nothing has none to show, so this goes back to the first one
    if (versions.length === 0) setDifference('');
  };
  const ownPhoto = (look: OwnPhotoButtonProps['look']) => (
    <OwnPhotoButton look={look} onPhoto={photo => save(preparePhoto(photo).then(onPhoto))} disabled={isSaving} />
  );
  const photosAgain = <Button variant="link" onClick={showPhotosAgain}>Show the photos again</Button>;

  const renderQuestion = () => {
    if (!brand) {
      return <>
        <SearchBox label="What brand is it?" placeholder="Everlane" onSearch={onBrand} />
        {ownPhoto('secondary')}
      </>;
    }
    if (isSearching) {
      return <Searching title={title} ownPhoto={ownPhoto('link')} />;
    }
    if (versions.length === 0) {
      return <>
        {searchFailed
          ? <Message tone="error" inline>We couldn't search the shops. You can still use your own photo.</Message>
          : <p>We couldn't find it in the shops. A photo of yours works best.</p>}
        {ownPhoto('primary')}
        <SearchBox label="Or describe it" placeholder="In brown suede" onSearch={searchAgain} />
        {difference && photosAgain}
      </>;
    }
    if (isDescribing) {
      return <>
        <SearchBox label="What's different?" placeholder="In brown suede" suggestions={DIFFERENCES} onSearch={searchAgain} />
        {ownPhoto('secondary')}
        {photosAgain}
      </>;
    }
    return (
      <VersionChoice
        question={isReplacing ? 'Pick another shop photo' : 'Which shop photo is it?'}
        versions={versions}
        brand={brand}
        ownPhoto={ownPhoto('link')}
        onChoose={version => save(onChoose(version))}
        onNone={() => setIsDescribing(true)}
        disabled={isSaving}
      />
    );
  };

  return (
    <div className="ShopVersions">
      <Heading level={3}>{title}</Heading>
      {saveFailed && <Message tone="error" inline>We couldn't use that one. Please try again, or try another photo.</Message>}
      {renderQuestion()}
    </div>
  );
};

export default ShopVersions;
