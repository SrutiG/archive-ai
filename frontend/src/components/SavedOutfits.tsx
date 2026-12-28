import React from 'react';
import './SavedOutfits.css';
import type { WardrobeItem } from '../App';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import LoadError from './LoadError';
import SavedOutfitList from './SavedOutfitList';

interface SavedOutfitsProps {
  outfits: SavedOutfit[];
  loading: boolean;
  loadFailed: boolean;
  reload: () => void;
  remove: (id: string) => Promise<boolean>;
  items: WardrobeItem[];
  apiUrl: string;
}

const SavedOutfits: React.FC<SavedOutfitsProps> = ({ loading, loadFailed, reload, ...list }) => {
  const { outfits } = list;

  if (loading) {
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
  return <SavedOutfitList {...list} />;
};

export default SavedOutfits;
