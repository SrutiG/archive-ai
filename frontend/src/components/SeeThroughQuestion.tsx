import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { getVisibleAttributes } from '../constants/wardrobeAttributeVisibility';
import { Button, Message } from '../design-system';
import { reportFailure } from '../utils/errorReports';
import { inTurns } from '../utils/inTurns';
import { changeItem } from '../utils/saveItem';
import PieceGrid from './PieceGrid';

const isSeeThrough = ({ sheerness }: WardrobeItem) => sheerness === 'sheer' || sheerness === 'semi-sheer';

/** Leaves out coats, warm knits, belts, hats, underwear and swimwear, where the answer is plain or does not matter. */
export const mayBeSeeThrough = ({ category, subCategory, warmth }: WardrobeItem) =>
  getVisibleAttributes({ category, subCategory }).includes('sheerness') &&
  !['Outerwear', 'Accessories', 'Underwear & Sleepwear', 'Swimwear'].includes(category) &&
  warmth !== 'warm';

interface SeeThroughQuestionProps {
  items: WardrobeItem[];
  onItemUpdated: (item: WardrobeItem) => void;
  onAnswered: () => void;
  apiUrl: string;
}

/** One question about all the new pieces at once. Those that we think are see-through start out picked. */
const SeeThroughQuestion: React.FC<SeeThroughQuestionProps> = ({ items, onItemUpdated, onAnswered, apiUrl }) => {
  const [pickedIds, setPickedIds] = useState(() => items.filter(isSeeThrough).map(({ id }) => id));
  const [isSaving, setIsSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  const saveAnswer = async (item: WardrobeItem) => {
    const isPicked = pickedIds.includes(item.id);
    // Keeps "semi-sheer" where we already knew it
    if (item.sheerness && isPicked === isSeeThrough(item)) return;
    const sheerness = isPicked ? 'sheer' : 'opaque';
    await changeItem(item.id, { sheerness });
    onItemUpdated({ ...item, sheerness });
  };

  const save = async () => {
    setIsSaving(true);
    setSaveFailed(false);
    try {
      await inTurns(items, saveAnswer);
      onAnswered();
    } catch (error) {
      reportFailure('Could not save which pieces are see-through', error);
      setSaveFailed(true);
      setIsSaving(false);
    }
  };

  return (
    <div className="AddClothes">
      <h3>Which ones are see-through?</h3>
      <p>Tap any you'd need a layer under. It keeps outfits wearable.</p>
      <PieceGrid items={items} pickedIds={pickedIds} onChange={setPickedIds} disabled={isSaving} apiUrl={apiUrl} />
      {saveFailed && <Message tone="error" inline>Your answer wasn't saved. Please try again.</Message>}
      <button type="button" className="AddClothes__link" onClick={onAnswered} disabled={isSaving}>Skip</button>
      <div className="AddClothes__actions">
        <Button onClick={save} disabled={isSaving}>
          {pickedIds.length > 0 ? `Save ${pickedIds.length} as see-through` : 'None of these'}
        </Button>
      </div>
    </div>
  );
};

export default SeeThroughQuestion;
