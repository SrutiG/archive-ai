import React from 'react';
import './PieceLine.css';
import type { WardrobeItem } from '../App';
import type { PieceSlot } from '../hooks/useOutfitChange';
import StockPhotoImage from './StockPhotoImage';

interface PieceLineProps {
  slot: PieceSlot;
  isDeleted: boolean;
  isPicking: boolean;
  onTogglePicking: () => void;
  /** With nothing, the piece is taken off. */
  onWear: (item?: WardrobeItem) => void;
  apiUrl: string;
}

function describeSlot({ original, worn }: PieceSlot, isDeleted: boolean): string | undefined {
  if (!worn) return isDeleted ? 'Deleted from your wardrobe' : 'Taken off';
  return original && worn.id !== original.id ? `In place of ${original.title}` : undefined;
}

/** A piece of an outfit that is being changed, and what can be done with it. */
const PieceLine: React.FC<PieceLineProps> = ({ slot, isDeleted, isPicking, onTogglePicking, onWear, apiUrl }) => {
  const { original, worn } = slot;
  const shown = worn ?? original;
  if (!shown) return null;
  const change = describeSlot(slot, isDeleted);

  return (
    <div className={`PieceLine ${worn ? '' : 'PieceLine--off'}`}>
      <StockPhotoImage item={shown} apiUrl={apiUrl} alt="" />
      <span className="PieceLine__title">
        {shown.title}
        {change && <small>{change}</small>}
      </span>
      {original && !worn && !isDeleted && (
        <button type="button" onClick={() => onWear(original)} aria-label={`Put back ${original.title}`}>Put back</button>
      )}
      {worn && (
        <>
          <button type="button" onClick={onTogglePicking} aria-expanded={isPicking} aria-label={`Swap ${worn.title}`}>Swap</button>
          <button type="button" onClick={() => onWear()} aria-label={`Take off ${worn.title}`}>Take off</button>
        </>
      )}
    </div>
  );
};

export default PieceLine;
