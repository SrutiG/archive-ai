import React, { useState } from 'react';
import type { WardrobeItem } from '../App';
import { Button, Heading, Message } from '../design-system';
import { useShopVersions } from '../hooks/useShopVersions';
import { changeItem } from '../utils/saveItem';
import { describePiece, savePhoto, saveVersion } from '../utils/shopVersions';
import DialogWindow from './DialogWindow';
import './PhotoRound.css';
import PhotoTile from './PhotoTile';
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

const RoundStatus: React.FC<{ position: number; total: number; savedTitle: string | null }> = ({ position, total, savedTitle }) => (
  <div className="PhotoRound__status">
    {position < total && <span>{position + 1} of {total}</span>}
    {savedTitle && <Message tone="success" inline>{savedTitle} saved</Message>}
  </div>
);

interface RoundSummaryProps {
  pieces: WardrobeItem[];
  isWithoutPhoto: (id: string) => boolean;
  onOpen: (id: string) => void;
}

/** Shown after the last piece, to go back to any of them. */
const RoundSummary: React.FC<RoundSummaryProps> = ({ pieces, isWithoutPhoto, onOpen }) => {
  const withPhoto = pieces.filter(({ id }) => !isWithoutPhoto(id)).length;
  return (
    <>
      <div>
        <Heading level={3}>
          {withPhoto === pieces.length ? 'Every piece has a photo' : `${withPhoto} of ${pieces.length} have a photo now`}
        </Heading>
        <p>Tap a piece to go back to it.</p>
      </div>
      <ul className="PhotoTiles">
        {pieces.map(({ id, title, imageUrl }) => (
          <PhotoTile key={id} title={title} imageUrl={isWithoutPhoto(id) ? undefined : imageUrl} onClick={() => onOpen(id)} />
        ))}
      </ul>
    </>
  );
};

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
  const [savedTitle, setSavedTitle] = useState<string | null>(null);
  const current = items.find(({ id }) => id === queue[position]);
  const next = items.find(({ id }) => id === queue[position + 1]);
  // Searched for while the user looks at this one, so that they do not have to wait
  useShopVersions({ description: next ? describePiece(next) : '', enabled: Boolean(next?.brand) });
  const hasPhoto = current !== undefined && !isWithoutPhoto(current.id);

  const goTo = (step: number) => {
    setSavedTitle(null);
    setPosition(step);
  };
  const save = async (saving: Promise<WardrobeItem>) => {
    const after = await saving;
    onItemUpdated(after);
    setSavedTitle(after.title);
    // The user may have gone to another piece in the meantime
    setPosition(shown => (shown === position ? position + 1 : shown));
  };

  return (
    <DialogWindow title="Find photos" size="medium" step={position} onRequestClose={onClose}>
      <div className="PhotoRound">
        <RoundStatus position={position} total={queue.length} savedTitle={savedTitle} />
        {!current && (
          <RoundSummary
            pieces={queue.flatMap(id => items.find(item => item.id === id) ?? [])}
            isWithoutPhoto={isWithoutPhoto}
            onOpen={id => goTo(queue.indexOf(id))}
          />
        )}
        {current && (
          <ShopVersions
            piece={current}
            isReplacing={hasPhoto}
            onBrand={async brand => {
              await changeItem(current.id, { brand });
              onItemUpdated({ ...current, brand });
            }}
            onChoose={version => save(saveVersion(current.id, version))}
            onPhoto={photo => save(savePhoto(current.id, photo))}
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
