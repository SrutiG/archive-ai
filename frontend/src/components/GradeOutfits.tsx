import React, { useState } from 'react';
import './GradeOutfits.css';
import type { WardrobeItem } from '../App';
import { Button, Heading } from '../design-system';
import { type PastOutfit, pastOutfitKey, usePastOutfits } from '../hooks/usePastOutfits';
import GradeForm from './GradeForm';
import LoadError from './LoadError';

interface GradeOutfitsProps {
  items: WardrobeItem[];
  apiUrl: string;
}

/** An outfit that got its first picture after it was graded still has something to grade. */
const isGraded = ({ outfitId, grade, picture }: PastOutfit): boolean =>
  (!outfitId || grade !== undefined) && (!picture || picture.grade !== undefined);

/** One thing after another that the app made, for the user to grade. */
const GradeOutfits: React.FC<GradeOutfitsProps> = ({ items, apiUrl }) => {
  const { outfits, loadFailed, reload, save } = usePastOutfits();

  if (loadFailed) {
    return <LoadError message="We couldn't load your past outfits. They are safe." onRetry={reload} />;
  }
  if (!outfits) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Loading past outfits...</p>
      </div>
    );
  }
  if (outfits.length === 0) {
    return (
      <div className="GradeOutfits__message">
        <Heading level={2}>Nothing to grade yet</Heading>
        <p>Every outfit and picture that the app makes for you is kept here.</p>
      </div>
    );
  }
  return <GradingRound outfits={outfits} onSave={save} items={items} apiUrl={apiUrl} />;
};

interface GradingRoundProps extends GradeOutfitsProps {
  outfits: PastOutfit[];
  onSave: ReturnType<typeof usePastOutfits>['save'];
}

const keysOf = (outfits: PastOutfit[]): string[] => outfits.map(pastOutfitKey);

const GradingRound: React.FC<GradingRoundProps> = ({ outfits, onSave, items, apiUrl }) => {
  // Fixed at the start, or an outfit would leave as soon as it is graded and Back could not return to it
  const [round, setRound] = useState(() => keysOf(outfits.filter(outfit => !isGraded(outfit))));
  const [position, setPosition] = useState(0);
  const graded = outfits.filter(isGraded);
  const outfit = outfits.find(other => pastOutfitKey(other) === round[position]);

  const startRound = (chosen: PastOutfit[]) => {
    setRound(keysOf(chosen));
    setPosition(0);
  };

  const goTo = (next: number) => {
    setPosition(next);
    window.scrollTo({ top: 0 });
  };

  if (!outfit) {
    const skipped = outfits.filter(other => !isGraded(other));
    return (
      <div className="GradeOutfits__message" role="status">
        <Heading level={2}>That was the last one</Heading>
        <p>You graded {graded.length} of {outfits.length}. New outfits and pictures are added here.</p>
        <div className="GradeOutfits__rounds">
          {skipped.length > 0 && <Button onClick={() => startRound(skipped)}>Grade the {skipped.length} you skipped</Button>}
          {graded.length > 0 && (
            <Button variant="secondary" onClick={() => startRound(graded)}>Look at your grades again</Button>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <p className="GradeOutfits__progress">
        {position + 1} of {round.length}. Every answer is optional, and you can stop at any time.
      </p>
      <GradeForm
        key={round[position]}
        outfit={outfit}
        items={items}
        onSave={async grades => {
          await onSave(outfit, grades);
          goTo(position + 1);
        }}
        onSkip={() => goTo(position + 1)}
        onBack={position > 0 ? () => goTo(position - 1) : undefined}
        apiUrl={apiUrl}
      />
    </>
  );
};

export default GradeOutfits;
