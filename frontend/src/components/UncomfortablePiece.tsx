import React from 'react';
import type { WardrobeItem } from '../App';
import { COMFORT_CHOICES } from '../constants/comfort';
import ChoiceChips from './ChoiceChips';
import PieceGrid from './PieceGrid';

export interface UncomfortableAnswer {
  itemId: string;
  /** Missing until the user has said how long the piece lasts. */
  comfort?: string;
}

interface UncomfortablePieceProps {
  pieces: WardrobeItem[];
  answer?: UncomfortableAnswer;
  onChange: (answer?: UncomfortableAnswer) => void;
  apiUrl: string;
}

/** Finds out which piece makes an outfit uncomfortable, so that later outfits know it too. */
const UncomfortablePiece: React.FC<UncomfortablePieceProps> = ({ pieces, answer, onChange, apiUrl }) => (
  <div className="UncomfortablePiece">
    <fieldset>
      <legend className="ds-label">Which piece? (Optional)</legend>
      <PieceGrid
        items={pieces}
        pickedIds={answer ? [answer.itemId] : []}
        onChange={pickedIds => {
          const itemId = pickedIds.find(id => id !== answer?.itemId);
          onChange(itemId ? { itemId } : undefined);
        }}
        disabled={false}
        apiUrl={apiUrl}
      />
    </fieldset>
    {answer && (
      <ChoiceChips
        name="uncomfortablePiece"
        label="How long is it comfortable to wear?"
        choices={COMFORT_CHOICES.filter(({ value }) => value !== 'all-day')}
        value={answer.comfort}
        onChange={comfort => onChange({ ...answer, comfort })}
        hint="We'll remember it for later outfits."
      />
    )}
  </div>
);

export default UncomfortablePiece;
