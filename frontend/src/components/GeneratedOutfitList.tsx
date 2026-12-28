import React from 'react';
import type { WardrobeItem } from '../App';
import type { GeneratedOutfit } from '../hooks/useGeneratedOutfits';
import type { FeedbackType } from '../hooks/useOutfitFeedback';
import { useOutfitPictures } from '../hooks/useOutfitPictures';
import { findOutfitPieces } from '../utils/outfitPieces';
import GeneratedOutfitCard from './GeneratedOutfitCard';
import GeneratedOutfitsHeader from './GeneratedOutfitsHeader';
import OutfitPictureSpace from './OutfitPictureSpace';

interface GeneratedOutfitListProps {
  outfits: GeneratedOutfit[];
  prompt?: string;
  items: WardrobeItem[];
  savingIndex: number | null;
  saveFailure: { outfit: GeneratedOutfit; message: string } | null;
  onRate: (index: number, type: FeedbackType) => void;
  onSave: (index: number) => void;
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
  savingIndex,
  saveFailure,
  onRate,
  onSave,
  apiUrl,
}) => {
  const pictures = useOutfitPictures();
  const undrawn = outfits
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
        {outfits.map((outfit, index) => (
          <GeneratedOutfitCard
            key={index}
            outfit={outfit}
            number={index + 1}
            items={items}
            isSaving={savingIndex === index}
            saveError={saveFailure?.outfit === outfit ? saveFailure.message : undefined}
            onRate={type => onRate(index, type)}
            onSave={() => onSave(index)}
            apiUrl={apiUrl}
            picture={renderPicture(outfit)}
          />
        ))}
      </div>
    </>
  );
};

export default GeneratedOutfitList;
