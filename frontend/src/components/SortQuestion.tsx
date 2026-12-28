import React, { useEffect, useRef, useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Message } from '../design-system';
import { SORT_QUESTIONS, type SortField } from '../constants/sortQuestions';
import { reportFailure } from '../utils/errorReports';
import { inTurns } from '../utils/inTurns';
import { changeItem } from '../utils/saveItem';
import PieceGrid from './PieceGrid';

const labelFor = (pickedCount: number) => {
  if (pickedCount === 0) return 'None of these';
  return pickedCount === 1 ? 'Just this one' : `These ${pickedCount}`;
};

interface SortQuestionProps {
  field: SortField;
  items: WardrobeItem[];
  onItemUpdated: (updatedItem: WardrobeItem) => void;
  onNext: () => void;
  apiUrl: string;
}

/** Fills in one detail of several pieces with two picks. Give it a key, so that each question starts fresh. */
const SortQuestion: React.FC<SortQuestionProps> = ({ field, items, onItemUpdated, onNext, apiUrl }) => {
  // Kept from the start, because an item leaves the wardrobe's list of missing details once it is saved
  const [asked] = useState(items);
  const [firstIds, setFirstIds] = useState<string[]>([]);
  const [secondIds, setSecondIds] = useState<string[]>([]);
  const [isAskingSecond, setIsAskingSecond] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const question = useRef<HTMLDivElement>(null);

  const { first, second, both, rest, hint, secondHint } = SORT_QUESTIONS[field];
  const leftForSecond = both ? asked : asked.filter(({ id }) => !firstIds.includes(id));
  const valueFor = ({ id }: WardrobeItem) => {
    if (both && firstIds.includes(id) && secondIds.includes(id)) return both;
    if (firstIds.includes(id)) return first.value;
    return secondIds.includes(id) ? second.value : rest;
  };

  // The second question may show the same pieces, so nobody would see that it changed after scrolling down
  useEffect(() => {
    if (isAskingSecond) {
      question.current?.scrollIntoView({ block: 'center' });
    }
  }, [isAskingSecond]);

  const save = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      await inTurns(asked, async item => {
        const change = { [field]: valueFor(item) };
        await changeItem(item.id, change);
        onItemUpdated({ ...item, ...change });
      });
      onNext();
    } catch (error) {
      reportFailure('Could not save how pieces were sorted', error);
      setSaveFailed(true);
      setSaving(false);
    }
  };

  const goOn = () => {
    if (isAskingSecond || leftForSecond.length === 0) {
      void save();
    } else {
      setIsAskingSecond(true);
    }
  };

  const shownHint = isAskingSecond ? secondHint : hint;
  const pickedIds = isAskingSecond ? secondIds : firstIds;
  return (
    <>
      <div ref={question} className="missing-fields-quiz-question">
        {isAskingSecond ? second.question : first.question}
      </div>
      {shownHint && <div className="missing-fields-quiz-description">{shownHint}</div>}
      <PieceGrid
        items={isAskingSecond ? leftForSecond : asked}
        pickedIds={pickedIds}
        onChange={isAskingSecond ? setSecondIds : setFirstIds}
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

export default SortQuestion;
