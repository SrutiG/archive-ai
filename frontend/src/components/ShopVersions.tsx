import React, { useEffect, useState } from 'react';
import { Button, Message } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { reportFailure } from '../utils/errorReports';
import type { FoundItem } from '../utils/findItems';
import { preparePhoto } from '../utils/preparePhoto';
import { describePiece, fillInFromVersion, type ShopVersion } from '../utils/shopVersions';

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
  <ul className="AddClothes__grid">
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
  item: FoundItem;
  onChange: (item: FoundItem) => void;
  onBack: () => void;
}

/** Finds a photo of one piece: from a shop's listing that the user recognizes, or one they take. */
const ShopVersions: React.FC<ShopVersionsProps> = ({ item, onChange, onBack }) => {
  const { versions, isSearching, error, search } = useShopVersions();
  const [brand, setBrand] = useState(item.values.brand);
  const [isFilling, setIsFilling] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const piece = { ...item, values: { ...item.values, brand } };
  const description = describePiece(piece.values);

  useEffect(() => {
    // Without a brand, "white linen shirt" could be from anywhere
    if (brand) void search(description);
  }, [brand, description, search]);

  const choose = async (version: ShopVersion) => {
    setIsFilling(true);
    setProblem(null);
    try {
      onChange(await fillInFromVersion(piece, version));
    } catch (failure) {
      reportFailure('Could not use a shop listing', failure);
      setProblem("We couldn't use that one. Please try again.");
      setIsFilling(false);
    }
  };

  const usePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const original = event.target.files?.[0];
    if (!original) return;
    try {
      const photo = await preparePhoto(original);
      onChange({ ...piece, photo, photoUrl: URL.createObjectURL(photo) });
    } catch (failure) {
      reportFailure('Could not open a photo', failure);
      setProblem("Your browser can't open this photo. Try a JPEG or PNG.");
    }
  };

  const found = isSearching ? null : versions;
  const hasVersions = Boolean(found?.length);

  return (
    <div className="AddClothes">
      <button type="button" className="AddClothes__link" onClick={onBack}>Back to all pieces</button>
      <h3>{hasVersions ? 'Which one is yours?' : item.values.title}</h3>
      {isSearching && <p role="status">Looking in shops for your {item.values.title}. This takes about ten seconds.</p>}
      <Problem text={error ?? problem} />
      {found?.length === 0 && <p>We couldn't find it in the shops. A photo of yours works best.</p>}
      {found && <VersionGrid versions={found} onChoose={choose} disabled={isFilling} />}
      {!brand && <SearchBox label="What brand is it?" placeholder="Everlane" onSearch={setBrand} />}
      {found && (
        <SearchBox
          label={hasVersions ? "Close, but not quite? Tell us what's different" : 'Or tell us more about it'}
          placeholder="The short version, in brown"
          suggestions={DIFFERENCES}
          onSearch={difference => search(description, difference)}
        />
      )}
      <div className="AddClothes__photos">
        <label>
          <input type="file" accept="image/*" onChange={usePhoto} disabled={isFilling} />
          Use my own photo
        </label>
      </div>
    </div>
  );
};

export default ShopVersions;
