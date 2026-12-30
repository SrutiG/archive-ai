import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Heading, Message } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { describeFilled, listFilled } from '../utils/filledDetails';
import { changeItem } from '../utils/saveItem';
import { describePiece, savePhoto, saveVersion } from '../utils/shopVersions';
import DialogWindow from './DialogWindow';
import './PhotoRound.css';
import { QuizProgress } from './QuizDialog';
import ShopVersions from './ShopVersions';

interface StepButtonsProps {
  /** Missing at the first piece. */
  onBack?: () => void;
  /** Missing after the last piece. */
  onNext?: () => void;
  nextLabel: string;
  onDone: () => void;
}

const StepButtons: React.FC<StepButtonsProps> = ({ onBack, onNext, nextLabel, onDone }) => (
  <div className="DialogWindow__actions">
    {onBack && <Button variant="secondary" className="DialogWindow__apart" onClick={onBack}>Back</Button>}
    {onNext ? <Button variant="secondary" onClick={onNext}>{nextLabel}</Button> : <Button onClick={onDone}>Done</Button>}
  </div>
);

/** Shown after the last piece, so that it can be gone back to as well. */
const RoundSummary: React.FC<{ total: number; skipped: number }> = ({ total, skipped }) => (
  <div>
    <Heading level={3}>{skipped === 0 ? 'Every piece has a photo' : 'That was the last one'}</Heading>
    {skipped > 0 && (
      <p>
        {total - skipped} of {total} have a photo now. Go back to one you skipped, or finish the rest another time.
      </p>
    )}
  </div>
);

interface PhotoRoundProps {
  /** The pieces to go through. Kept from the start, so that saving a photo does not shift the ones still to come. */
  queue: string[];
  items: WardrobeItem[];
  isWithoutPhoto: (id: string) => boolean;
  onItemUpdated: (item: WardrobeItem) => void;
  onClose: () => void;
}

/** Offers photos from shops for one piece at a time. */
const PhotoRound: React.FC<PhotoRoundProps> = ({ queue, items, isWithoutPhoto, onItemUpdated, onClose }) => {
  const [position, setPosition] = useState(0);
  const [filledText, setFilledText] = useState<string | null>(null);
  const current = items.find(({ id }) => id === queue[position]);
  const next = items.find(({ id }) => id === queue[position + 1]);
  // Searched for while the user looks at this one, so that they do not have to wait
  useShopVersions({ description: next ? describePiece(next) : '', enabled: Boolean(next?.brand) });
  const hasPhoto = current !== undefined && !isWithoutPhoto(current.id);

  const goTo = (step: number) => {
    setFilledText(null);
    setPosition(step);
  };
  const save = async (before: WardrobeItem, saving: Promise<WardrobeItem>) => {
    const after = await saving;
    onItemUpdated(after);
    // A photo that no longer opened counts as none
    setFilledText(describeFilled(listFilled({ ...before, imageUrl: '' }, after), after.title));
    // The user may have gone to another piece in the meantime
    setPosition(shown => (shown === position ? position + 1 : shown));
  };

  return (
    <DialogWindow title="Find photos" size="medium" step={position} onRequestClose={onClose}>
      <div className="PhotoRound">
        <QuizProgress step={Math.min(position + 1, queue.length)} total={queue.length} />
        {filledText && <Message tone="success" inline>{filledText}</Message>}
        {!current && <RoundSummary total={queue.length} skipped={queue.filter(isWithoutPhoto).length} />}
        {current && hasPhoto && <p>This one has a photo now. Pick another to replace it.</p>}
        {current && (
          <ShopVersions
            piece={current}
            onBrand={async brand => {
              await changeItem(current.id, { brand });
              onItemUpdated({ ...current, brand });
            }}
            onChoose={version => save(current, saveVersion(current.id, version))}
            onPhoto={photo => save(current, savePhoto(current.id, photo))}
          />
        )}
      </div>
      <StepButtons
        onBack={position > 0 ? () => goTo(position - 1) : undefined}
        onNext={current && (() => goTo(position + 1))}
        nextLabel={hasPhoto ? 'Next' : 'Skip'}
        onDone={onClose}
      />
    </DialogWindow>
  );
};

export default PhotoRound;
