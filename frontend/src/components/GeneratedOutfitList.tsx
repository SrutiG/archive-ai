import React from 'react';
import type { WardrobeItem } from '../App';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import { useOutfitPictures } from '../hooks/useOutfitPictures';
import { findOutfitPieces } from '../utils/outfitPieces';
import DislikedOutfit from './DislikedOutfit';
import GeneratedOutfitCard from './GeneratedOutfitCard';
import GeneratedOutfitsHeader from './GeneratedOutfitsHeader';
import OutfitPictureSpace from './OutfitPictureSpace';

export interface PendingAction {
  index: number;
  name: 'save' | 'like' | 'undo';
}

export interface ActionFailure {
  outfit: GeneratedOutfit;
  message: string;
}

interface GeneratedOutfitListProps {
  outfits: GeneratedOutfit[];
  prompt?: string;
  items: WardrobeItem[];
  pending: PendingAction | null;
  failure: ActionFailure | null;
  /** The ids of the likes and dislikes that have a reason. */
  explainedFeedback: string[];
  onLike: (index: number) => void;
  /** Opens the question about what works or what was off. */
  onExplain: (index: number, type: FeedbackType) => void;
  onSave: (index: number) => void;
  onUndoDislike: (index: number, dislikeId: string) => void;
  /** The dislike that was saved just now. */
  newDislikeId?: string;
  apiUrl: string;
}

/** Undefined when a piece has left the wardrobe, because then the outfit cannot be drawn. */
function idsToDraw(outfit: GeneratedOutfit, items: WardrobeItem[]): string[] | undefined {
  const pieces = findOutfitPieces({ itemIds: [], itemTitles: outfit.items }, items);
  const itemIds = pieces.flatMap(({ item }) => item?.id ?? []);
  return itemIds.length === pieces.length ? itemIds : undefined;
}

/** A set of outfits, and their pictures on a mannequin. */
const GeneratedOutfitList: React.FC<GeneratedOutfitListProps> = ({
  outfits,
  prompt,
  items,
  pending,
  failure,
  explainedFeedback,
  onLike,
  onExplain,
  onSave,
  onUndoDislike,
  newDislikeId,
  apiUrl,
}) => {
  const pictures = useOutfitPictures();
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
        canDraw={pictures.remaining !== 0}
        onDraw={() => pictures.draw([itemIds])}
        apiUrl={apiUrl}
      />
    );
  };

  const errorOf = (outfit: GeneratedOutfit) => (failure?.outfit === outfit ? failure.message : undefined);
  const hasReason = (feedbackId?: string) => feedbackId !== undefined && explainedFeedback.includes(feedbackId);

  const renderDisliked = (outfit: GeneratedOutfit, index: number, dislikeId: string) => (
    <DislikedOutfit
      key={index}
      number={index + 1}
      hasReason={hasReason(dislikeId)}
      isNew={dislikeId === newDislikeId}
      isUndoing={pending?.index === index}
      error={errorOf(outfit)}
      onUndo={() => onUndoDislike(index, dislikeId)}
    />
  );

  const renderCard = (outfit: GeneratedOutfit, index: number) => (
    <GeneratedOutfitCard
      key={index}
      outfit={outfit}
      number={index + 1}
      items={items}
      pendingAction={pending?.index === index ? pending.name : undefined}
      error={errorOf(outfit)}
      isLikeExplained={hasReason(outfit.likeId)}
      onLike={() => onLike(index)}
      onExplain={type => onExplain(index, type)}
      onSave={() => onSave(index)}
      apiUrl={apiUrl}
      picture={renderPicture(outfit)}
    />
  );

  return (
    <>
      <GeneratedOutfitsHeader
        count={outfits.length}
        prompt={prompt}
        undrawnCount={undrawn.length}
        picturesLeft={pictures.remaining}
        onDrawAll={() => pictures.draw(undrawn)}
      />
      <div className="outfits-list">
        {outfits.map((outfit, index) =>
          outfit.dislikeId ? renderDisliked(outfit, index, outfit.dislikeId) : renderCard(outfit, index)
        )}
      </div>
    </>
  );
};

export default GeneratedOutfitList;
