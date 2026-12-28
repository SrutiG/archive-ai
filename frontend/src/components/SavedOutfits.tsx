import React from 'react';
import { Link } from 'react-router-dom';
import './ItemList.css';
import './SavedOutfits.css';
import type { WardrobeItem } from '../App';
import { Heading } from '../design-system';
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
    return (
      <div className="ItemList__empty">
        <Heading level={2}>No saved outfits yet</Heading>
        <p>When you like an outfit, it is kept here with its pieces and styling tips.</p>
        <Link className="ds-button ds-button--primary ds-button--medium" to="?">Create outfits</Link>
      </div>
    );
  }
  return <SavedOutfitList {...list} />;
};

export default SavedOutfits;
