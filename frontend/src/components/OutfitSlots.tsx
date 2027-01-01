import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import type { PieceSlot, useOutfitChange } from '../hooks/useOutfitChange';
import PieceLine from './PieceLine';
import PiecePicker from './PiecePicker';

interface OutfitSlotsProps {
  change: ReturnType<typeof useOutfitChange>;
  deletedIds: string[];
  items: WardrobeItem[];
  apiUrl: string;
}

/** In place of the key of a line, while the user picks a piece to add. */
const NEW_PIECE = 'new piece';

/** The pieces of an outfit, each to take off or swap, and a way to add more. */
const OutfitSlots: React.FC<OutfitSlotsProps> = ({ change, deletedIds, items, apiUrl }) => {
  const { slots, worn, wear, add } = change;
  const [picking, setPicking] = useState<string>();
  const toggle = (key: string) => setPicking(picking === key ? undefined : key);

  const pickFor = (slot?: PieceSlot) => (item?: WardrobeItem) => {
    setPicking(undefined);
    if (slot) wear(slot.key, item);
    else if (item) add(item);
  };

  const renderPicker = (slot?: PieceSlot) => (
    <PiecePicker
      label={slot?.worn ? `Swap ${slot.worn.title}` : 'Add a piece'}
      items={items.filter(({ id }) => !worn.some(piece => piece.id === id))}
      wornWith={worn.filter(piece => piece !== slot?.worn)}
      startCategory={slot?.worn?.category}
      onPick={pickFor(slot)}
      apiUrl={apiUrl}
    />
  );

  return (
    <div className="ChangeOutfitDialog__pieces">
      <ul>
        {slots.map(slot => (
          <li key={slot.key}>
            <PieceLine
              slot={slot}
              isDeleted={deletedIds.includes(slot.key)}
              isPicking={picking === slot.key}
              onTogglePicking={() => toggle(slot.key)}
              onWear={pickFor(slot)}
              apiUrl={apiUrl}
            />
            {picking === slot.key && renderPicker(slot)}
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="small" onClick={() => toggle(NEW_PIECE)} aria-expanded={picking === NEW_PIECE}>
        Add a piece
      </Button>
      {picking === NEW_PIECE && renderPicker()}
    </div>
  );
};

export default OutfitSlots;
