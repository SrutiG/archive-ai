import React, { useState } from 'react';
import './SavedOutfits.css';
import type { WardrobeItem } from '../App';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import { matchesSearch, searchableText } from '../utils/filterItems';
import { findOutfitPieces } from '../utils/outfitPieces';
import LoadError from './LoadError';
import SavedOutfitCard from './SavedOutfitCard';
import SavedOutfitDialog from './SavedOutfitDialog';

interface SavedOutfitsProps {
  outfits: SavedOutfit[];
  loading: boolean;
  loadFailed: boolean;
  reload: () => void;
  remove: (id: string) => Promise<boolean>;
  items: WardrobeItem[];
  apiUrl: string;
}

const SavedOutfits: React.FC<SavedOutfitsProps> = ({ outfits, loading, loadFailed, reload, remove, items, apiUrl }) => {
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  if (loading && outfits.length === 0) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Loading saved outfits...</p>
      </div>
    );
  }
  if (loadFailed) {
    return <LoadError message="We couldn't load your saved outfits. They are safe." onRetry={reload} />;
  }
  if (outfits.length === 0) {
    return <p className="SavedOutfits__empty">No saved outfits yet. Create some, then save the ones you like.</p>;
  }

  const withPieces = outfits.map(outfit => ({ outfit, pieces: findOutfitPieces(outfit, items) }));
  const shown = withPieces.filter(({ outfit, pieces }) => {
    const pieceText = pieces.map(({ item, title }) => (item ? searchableText(item) : title));
    return matchesSearch([outfit.prompt, ...pieceText].join(' '), search);
  });
  const opened = withPieces.find(({ outfit }) => outfit.id === openId);

  return (
    <section className="SavedOutfits" aria-label="Saved outfits">
      <input
        type="search"
        className="SavedOutfits__search"
        aria-label="Search saved outfits"
        placeholder="Search items, colors, occasions"
        value={search}
        onChange={event => setSearch(event.target.value)}
      />
      {shown.length === 0 && <p className="SavedOutfits__empty">No saved outfit matches this search.</p>}
      <div className="SavedOutfits__grid">
        {shown.map(({ outfit, pieces }) => (
          <SavedOutfitCard key={outfit.id} outfit={outfit} pieces={pieces} onOpen={() => setOpenId(outfit.id)} apiUrl={apiUrl} />
        ))}
      </div>
      {opened && (
        <SavedOutfitDialog {...opened} onDelete={remove} onClose={() => setOpenId(null)} apiUrl={apiUrl} />
      )}
    </section>
  );
};

export default SavedOutfits;
