import React, { useState } from 'react';
import './ReadyOutfits.css';
import type { WardrobeItem } from '../App';
import { useReadyOutfits } from '../hooks/useReadyOutfits';
import type { SavedOutfit } from '../hooks/useSavedOutfits';
import type { OutfitPlan } from '../utils/outfitPlan';
import SavedOutfitCard from './SavedOutfitCard';
import SavedOutfitDialog from './SavedOutfitDialog';

const MAX_SHOWN = 6;

interface ReadyOutfitsProps {
  plan: OutfitPlan;
  outfits: SavedOutfit[];
  items: WardrobeItem[];
  onDelete: (id: string) => Promise<boolean>;
  apiUrl: string;
}

/** Saved outfits that fit how the user feels today, for when there is no time to make new ones. */
const ReadyOutfits: React.FC<ReadyOutfitsProps> = ({ plan, outfits, items, onDelete, apiUrl }) => {
  const { ready, temperatureLabel, isChecking, checkFailed } = useReadyOutfits(plan, outfits, items);
  const [isOpen, setIsOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  if (isChecking) {
    return <p className="ReadyOutfits__status" role="status">Checking which saved outfits work without hair or makeup...</p>;
  }
  if (checkFailed) {
    return <p className="ReadyOutfits__status" role="status">We couldn&apos;t check your saved outfits. You can still make new ones.</p>;
  }
  if (ready.length === 0) {
    return null;
  }

  const opened = ready.find(({ outfit }) => outfit.id === openId);
  return (
    <section className="ReadyOutfits" aria-label="Ready to wear">
      <button type="button" className="ReadyOutfits__toggle" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
        <span>
          <strong>Ready to wear</strong> · {ready.length} saved {ready.length === 1 ? 'outfit' : 'outfits'}
          {temperatureLabel && ` for ${temperatureLabel}`}
        </span>
        <span aria-hidden="true">{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="ReadyOutfits__grid">
          {ready.slice(0, MAX_SHOWN).map(({ outfit, pieces }) => (
            <SavedOutfitCard key={outfit.id} outfit={outfit} pieces={pieces} onOpen={() => setOpenId(outfit.id)} apiUrl={apiUrl} />
          ))}
        </div>
      )}
      {opened && <SavedOutfitDialog {...opened} onDelete={onDelete} onClose={() => setOpenId(null)} apiUrl={apiUrl} />}
    </section>
  );
};

export default ReadyOutfits;
