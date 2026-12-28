import React, { useState } from 'react';
import { Button, Message } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { reportFailure } from '../utils/errorReports';
import { preparePhoto } from '../utils/preparePhoto';
import './PieceGrid.css';
import { describePiece, type ShopVersion } from '../utils/shopVersions';

const DIFFERENCES = ['Shorter', 'Longer', 'More cropped', 'Different color', 'Different material'];
/** The server takes no more. */
const MAX_LENGTH = 300;

interface SearchBoxProps {
  label: string;
  placeholder: string;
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
    <form className="AddClothes__list" onSubmit={submit}>
      <label htmlFor="shop-search">{label}</label>
      {suggestions.length > 0 && (
        <div className="AddClothes__suggestions">
          {suggestions.map(suggestion => (
            <button key={suggestion} type="button" onClick={() => setText(suggestion)}>{suggestion}</button>
          ))}
        </div>
      )}
      <input
        id="shop-search"
        type="text"
        value={text}
        onChange={event => setText(event.target.value)}
        placeholder={placeholder}
        maxLength={MAX_LENGTH}
      />
      <Button type="submit" variant="secondary" disabled={text.trim() === ''}>Search</Button>
    </form>
  );
};

interface VersionGridProps {
  versions: ShopVersion[];
  onChoose: (version: ShopVersion) => void;
  disabled: boolean;
}

const VersionGrid: React.FC<VersionGridProps> = ({ versions, onChoose, disabled }) => (
  <ul className="PieceGrid">
    {versions.map(version => (
      <li key={version.imageUrl}>
        <button type="button" onClick={() => onChoose(version)} disabled={disabled}>
          <img src={version.imageUrl} alt="" referrerPolicy="no-referrer" />
          {version.title}
        </button>
      </li>
    ))}
  </ul>
);

const Problem: React.FC<{ text: string | null }> = ({ text }) => text && <Message tone="error" inline>{text}</Message>;

interface ShopVersionsProps {
  piece: { title: string; brand?: string };
  onBrand: (brand: string) => void;
  /** Resolves once the listing has filled in the piece. */
  onChoose: (version: ShopVersion) => Promise<unknown>;
  onPhoto: (photo: File) => Promise<unknown>;
}

/** Finds a photo of one piece: from a shop's listing that the user recognizes, or one they take. */
const ShopVersions: React.FC<ShopVersionsProps> = ({ piece, onBrand, onChoose, onPhoto }) => {
  const { title, brand } = piece;
  const [difference, setDifference] = useState('');
  // Without a brand, "white linen shirt" could be from anywhere
  const { versions, isSearching, searchFailed } = useShopVersions({
    description: describePiece(piece),
    difference,
    enabled: Boolean(brand),
  });
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (saving: Promise<unknown>) => {
    setIsSaving(true);
    setProblem(null);
    try {
      await saving;
    } catch (error) {
      reportFailure('Could not use a photo for a piece', error);
      setProblem("We couldn't use that one. Please try again, or try another photo.");
    } finally {
      setIsSaving(false);
    }
  };

  const usePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const original = event.target.files?.[0];
    if (original) void save(preparePhoto(original).then(onPhoto));
  };

  const hasVersions = Boolean(versions?.length);

  return (
    <>
      <h3>{hasVersions ? 'Which one is yours?' : title}</h3>
      {hasVersions && <p>{title}</p>}
      {isSearching && <p role="status">Looking in shops for your {title}. This takes about ten seconds.</p>}
      <Problem text={searchFailed ? "We couldn't search the shops. You can still use your own photo." : problem} />
      {versions?.length === 0 && <p>We couldn't find it in the shops. A photo of yours works best.</p>}
      {versions && <VersionGrid versions={versions} onChoose={version => save(onChoose(version))} disabled={isSaving} />}
      {!brand && <SearchBox label="What brand is it?" placeholder="Everlane" onSearch={onBrand} />}
      {versions && (
        <SearchBox
          label={hasVersions ? "Close, but not quite? Tell us what's different" : 'Or tell us more about it'}
          placeholder="The short version, in brown"
          suggestions={DIFFERENCES}
          onSearch={setDifference}
        />
      )}
      <div className="AddClothes__photos">
        <label>
          <input type="file" accept="image/*" onChange={usePhoto} disabled={isSaving} />
          Use my own photo
        </label>
      </div>
    </>
  );
};

export default ShopVersions;
