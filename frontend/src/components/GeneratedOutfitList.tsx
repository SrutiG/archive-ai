import React from 'react';
import type { WardrobeItem } from '../App';
import { Button } from '../design-system';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import type { useOutfitPictures } from '../hooks/useOutfitPictures';
import { findOutfitPieces } from '../utils/outfitPieces';
import DislikedOutfit from './DislikedOutfit';
import GeneratedOutfitCard from './GeneratedOutfitCard';
import GeneratedOutfitsHeader from './GeneratedOutfitsHeader';
import OutfitPictureSpace from './OutfitPictureSpace';

export interface PendingAction {
  index: number;
  name: 'like' | 'undo';
}

export interface ActionFailure {
  index: number;
  message: string;
}

interface GeneratedOutfitListProps {
  outfits: GeneratedOutfit[];
  items: WardrobeItem[];
  pending: PendingAction | null;
  failure: ActionFailure | null;
  /** The ids of the likes and dislikes that have a reason. */
  explainedFeedback: string[];
  onLike: (index: number) => void;
  /** Opens the question about what works or what was off. */
  onExplain: (index: number, type: FeedbackType) => void;
  onUndoLike: (index: number) => void;
  /** Opens the window to change its pieces. */
  onChange: (index: number) => void;
  pictures: ReturnType<typeof useOutfitPictures>;
  onUndoDislike: (index: number, dislikeId: string) => void;
  /** The dislike that was saved just now. */
  newDislikeId?: string;
  /** Shown under a dislike that has a reason. */
  renderItemUpdates: (dislikeId: string) => React.ReactNode;
  apiUrl: string;
}

/** Undefined when a piece has left the wardrobe, because then the outfit cannot be drawn. */
function idsToDraw(outfit: GeneratedOutfit, items: WardrobeItem[]): string[] | undefined {
  const pieces = findOutfitPieces({ itemIds: [], itemTitles: outfit.items }, items);
  const itemIds = pieces.flatMap(({ item }) => item?.id ?? []);
  return itemIds.length === pieces.length ? itemIds : undefined;
}

/** A set of outfits, and their pictures. */
const GeneratedOutfitList: React.FC<GeneratedOutfitListProps> = props => {
  const { outfits, items, pictures, pending, failure, explainedFeedback, newDislikeId, renderItemUpdates, apiUrl } = props;
  const { onLike, onExplain, onUndoLike, onUndoDislike, onChange } = props;
  const undrawn = outfits
    .filter(({ dislikeId }) => !dislikeId)
    .map(outfit => idsToDraw(outfit, items))
    .filter(itemIds => itemIds !== undefined)
    .filter(itemIds => !pictures.find(itemIds).imageUrl && !pictures.find(itemIds).isBeingDrawn);

  const renderPicture = (outfit: GeneratedOutfit) => {
    const itemIds = idsToDraw(outfit, items);
    return itemIds && (
      <OutfitPictureSpace
        picture={pictures.find(itemIds)}
        itemIds={itemIds}
        isOnMe={pictures.isOnMe}
        canDraw={pictures.remaining !== 0}
        onDraw={() => pictures.draw([itemIds])}
        apiUrl={apiUrl}
      />
    );
  };

  const errorOf = (index: number) => (failure?.index === index ? failure.message : undefined);
  const hasReason = (feedbackId?: string) => feedbackId !== undefined && explainedFeedback.includes(feedbackId);

  const renderDisliked = (index: number, dislikeId: string) => (
    <DislikedOutfit
      key={index}
      number={index + 1}
      hasReason={hasReason(dislikeId)}
      isNew={dislikeId === newDislikeId}
      isUndoing={pending?.index === index}
      error={errorOf(index)}
      onUndo={() => onUndoDislike(index, dislikeId)}
      itemUpdates={hasReason(dislikeId) && renderItemUpdates(dislikeId)}
    />
  );

  const renderCard = (outfit: GeneratedOutfit, index: number) => (
    <GeneratedOutfitCard
      key={index}
      outfit={outfit}
      number={index + 1}
      items={items}
      pendingAction={pending?.index === index ? pending.name : undefined}
      error={errorOf(index)}
      isLikeExplained={hasReason(outfit.likeId)}
      onLike={() => onLike(index)}
      onExplain={type => onExplain(index, type)}
      onUndo={() => onUndoLike(index)}
      changeButton={idsToDraw(outfit, items) && <Button variant="secondary" onClick={() => onChange(index)}>Change it</Button>}
      apiUrl={apiUrl}
      picture={renderPicture(outfit)}
    />
  );

  return (
    <>
      <GeneratedOutfitsHeader
        count={outfits.length}
        undrawnCount={undrawn.length}
        isOnMe={pictures.isOnMe}
        picturesLeft={pictures.remaining}
        onDrawAll={() => pictures.draw(undrawn)}
      />
      <div className="outfits-list">
        {outfits.map((outfit, index) =>
          outfit.dislikeId ? renderDisliked(index, outfit.dislikeId) : renderCard(outfit, index)
        )}
      </div>
    </>
  );
};

export default GeneratedOutfitList;
