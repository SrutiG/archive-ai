import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { reportFailure } from '../utils/errorReports';
import { inTurns } from '../utils/inTurns';
import { changeItem } from '../utils/saveItem';
import PieceGrid from './PieceGrid';

const labelFor = (pickedCount: number) => {
  if (pickedCount === 0) return 'None of these';
  return pickedCount === 1 ? 'Just this one' : `These ${pickedCount}`;
};

interface WarmthQuestionProps {
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  onNext: () => void;
  apiUrl: string;
}

/** Tells how warm several pieces are with two picks: snow, then hot days. What is left is in between. */
const WarmthQuestion: React.FC<WarmthQuestionProps> = ({ items, onItemUpdated, onNext, apiUrl }) => {
  // Kept from the start, because an item leaves the wardrobe's list of missing details once it is saved
  const [asked] = useState(items);
  const [snowIds, setSnowIds] = useState<string[]>([]);
  const [hotIds, setHotIds] = useState<string[]>([]);
  const [isAskingHot, setIsAskingHot] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const notForSnow = asked.filter(({ id }) => !snowIds.includes(id));

  const warmthOf = ({ id }: WardrobeItem) => {
    if (snowIds.includes(id)) return 'warm';
    return hotIds.includes(id) ? 'lightweight' : 'medium';
  };

  const save = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await inTurns(asked, async item => {
        const warmth = warmthOf(item);
        await changeItem(item.id, { warmth });
        onItemUpdated({ ...item, warmth });
      });
      onNext();
    } catch (error) {
      reportFailure('Could not save how warm pieces are', error);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  const goOn = () => {
    if (isAskingHot || notForSnow.length === 0) {
      void save();
    } else {
      setIsAskingHot(true);
    }
  };

  const pickedIds = isAskingHot ? hotIds : snowIds;
  return (
    <>
      <div className="missing-fields-quiz-question">
        {isAskingHot ? 'And which are for hot days?' : 'Which would you wear in the snow?'}
      </div>
      <PieceGrid
        items={isAskingHot ? notForSnow : asked}
        pickedIds={pickedIds}
        onChange={isAskingHot ? setHotIds : setSnowIds}
        disabled={saving}
        apiUrl={apiUrl}
      />
      {saveFailed && <Message tone="error" inline className="missing-fields-quiz-error">That answer wasn't saved. Please try again.</Message>}
      <div className="missing-fields-quiz-actions">
        <Button onClick={goOn} disabled={saving}>{labelFor(pickedIds.length)}</Button>
        <button className="skip-button" onClick={onNext} disabled={saving}>Skip</button>
      </div>
    </>
  );
};

export default WarmthQuestion;
