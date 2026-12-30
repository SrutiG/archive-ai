import React from 'react';
import { getMaterialOptions } from '../constants/materials';
import { COLOR_OPTIONS } from '../constants/wardrobeAttributes';
import { Button, Message } from '../design-system';
import type { useFoundItems } from '../hooks/useFoundItems';
import type { FoundItem } from '../utils/findItems';
import type { ShopVersion } from '../utils/shopVersions';
import type { AutocompleteOption } from './AttributeAutocomplete';
import VersionStrip from './VersionStrip';

const labelsOf = (options: AutocompleteOption[], values: string[]) =>
  values.map(value => options.find(option => option.value === value)?.label ?? value).join(', ');

/** "Medium" alone does not say medium what. */
const WARMTH_IN_WORDS: Record<string, string> = { lightweight: 'Lightweight', medium: 'Medium warmth', warm: 'Warm' };

/** Each search costs about a cent, so a long list searches for its first pieces and offers a button for the rest. */
const MAX_SEARCHES = 10;

const normalize = (title: string) => title.trim().toLowerCase();

interface FoundItemRowProps {
  item: FoundItem;
  isOwned: boolean;
  onOpen: () => void;
  onFindPhoto: () => void;
  onNoneTheirs: () => void;
  onChooseVersion: (version: ShopVersion) => Promise<void>;
  /** Looks for a photo in shops without being asked. */
  isSearchedFor: boolean;
  onRemove: () => void;
  disabled: boolean;
}

const FoundItemRow: React.FC<FoundItemRowProps> = ({
  item,
  isOwned,
  onOpen,
  onFindPhoto,
  onNoneTheirs,
  onChooseVersion,
  isSearchedFor,
  onRemove,
  disabled,
}) => {
  const { values, isMaterialGuessed, isNamedByLink } = item;
  const picture = item.photoUrl ?? item.imageUrl;
  const details = [
    { name: 'color', text: labelsOf(COLOR_OPTIONS, values.colors), isGuess: false },
    { name: 'material', text: labelsOf(getMaterialOptions(values), values.fabrics), isGuess: isMaterialGuessed },
    { name: 'warmth', text: WARMTH_IN_WORDS[values.warmth] ?? '', isGuess: true },
  ].filter(({ text }) => text);

  return (
    <li>
      {!picture && (
        <button type="button" className="FoundItemList__find-photo" onClick={onFindPhoto} disabled={disabled} aria-label={`Find a photo of ${values.title}`}>
          Find photo
        </button>
      )}
      <button type="button" className="FoundItemList__item" onClick={onOpen} disabled={disabled} aria-label={`Change ${values.title}`}>
        {picture && <img src={picture} alt="" referrerPolicy="no-referrer" />}
        <span className="FoundItemList__text">
          <strong>{values.title}</strong>
          {isOwned && <small>You already have a piece with this name.</small>}
          {isNamedByLink && <small>The shop's page didn't open, so this comes from the link.</small>}
          <span className="FoundItemList__details">
            {details.map(({ name, text, isGuess }) => (
              <span key={name} className={isGuess ? 'is-guess' : undefined}>{text}</span>
            ))}
          </span>
        </span>
      </button>
      <button type="button" className="FoundItemList__remove" onClick={onRemove} disabled={disabled} aria-label={`Leave out ${values.title}`}>
        ×
      </button>
      {isSearchedFor && <VersionStrip item={item} onChoose={onChooseVersion} onNoneTheirs={onNoneTheirs} disabled={disabled} />}
    </li>
  );
};

const pieces = (count: number) => (count === 1 ? '1 piece' : `${count} pieces`);

const headingFor = (count: number, readingCount: number) => {
  if (count > 0) return `We found ${pieces(count)}`;
  return readingCount > 0 ? 'Looking for your pieces' : 'No pieces yet';
};

interface FoundItemListProps {
  found: ReturnType<typeof useFoundItems>;
  ownedTitles: string[];
  onOpen: (key: string) => void;
  onFindPhoto: (key: string) => void;
  onNoneTheirs: (key: string) => void;
  onAddMore: () => void;
  onAddAll: () => void;
}

/** Everything that was found, to skim before it is added. */
const FoundItemList: React.FC<FoundItemListProps> = props => {
  const { found, ownedTitles, onOpen, onFindPhoto, onNoneTheirs, onAddMore, onAddAll } = props;
  const { items, readingCount, problems, isAdding } = found;
  const searchedKeys = items
    .filter(({ values, photoUrl, imageUrl }) => values.brand && !photoUrl && !imageUrl)
    .slice(0, MAX_SEARCHES)
    .map(({ key }) => key);
  const owned = new Set(ownedTitles.map(normalize));

  return (
    <div className="AddClothes">
      <h3>{headingFor(items.length, readingCount)}</h3>
      {items.length > 0 && (
        <p>
          Tap a piece if something's wrong. <span className="is-guess">Dashed</span> means it's our guess.
        </p>
      )}
      {readingCount > 0 && <p role="status">Still reading {readingCount === 1 ? 'one more' : `${readingCount} more`}…</p>}
      {problems.map(problem => (
        <Message key={problem} tone="error" inline>{problem}</Message>
      ))}
      <ul className="FoundItemList">
        {items.map(item => (
          <FoundItemRow
            key={item.key}
            item={item}
            isOwned={owned.has(normalize(item.values.title))}
            onOpen={() => onOpen(item.key)}
            onFindPhoto={() => onFindPhoto(item.key)}
            onNoneTheirs={() => onNoneTheirs(item.key)}
            onChooseVersion={version => found.fillIn(item.key, version)}
            isSearchedFor={searchedKeys.includes(item.key)}
            onRemove={() => found.remove(item.key)}
            disabled={isAdding}
          />
        ))}
      </ul>
      <button type="button" className="AddClothes__link" onClick={onAddMore} disabled={isAdding}>Find more</button>
      {items.length > 0 && (
        <div className="AddClothes__actions">
          <Button onClick={onAddAll} disabled={isAdding || readingCount > 0}>
            {isAdding ? 'Adding…' : `Add ${items.length > 1 ? 'all ' : ''}${pieces(items.length)}`}
          </Button>
        </div>
      )}
    </div>
  );
};

export default FoundItemList;
