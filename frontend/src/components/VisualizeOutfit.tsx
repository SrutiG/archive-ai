import React, { useState } from 'react';
import './VisualizeOutfit.css';
import { Button, Message } from '../design-system';
import { useOutfitPicture } from '../hooks/useOutfitPicture';
import DialogWindow from './DialogWindow';

interface VisualizeOutfitProps {
  itemIds: string[];
  apiUrl: string;
  /** There is a saved picture, so pressing the button costs nothing. */
  hasPicture?: boolean;
  /** The saved picture, to press in place of a button. */
  children?: React.ReactNode;
}

const describeSources = (drawnFromPhotos: string[]): string =>
  drawnFromPhotos.length > 0
    ? `Drawn by AI from your photos of: ${drawnFromPhotos.join(', ')}. Any other pieces come from written details, so they can look different from the real ones.`
    : "Drawn by AI from your items' written details, so pieces can look different from the real ones. Add photos of them to get closer.";

/** A button that shows a picture of the outfit. Nothing is paid for until it is pressed. */
const VisualizeOutfit: React.FC<VisualizeOutfitProps> = ({ itemIds, apiUrl, hasPicture = false, children }) => {
  const [isShown, setIsShown] = useState(false);
  const { picture, error, isLoading, open, redraw } = useOutfitPicture(itemIds);

  const show = () => {
    setIsShown(true);
    open();
  };

  return (
    <>
      {children ? (
        <button type="button" className="VisualizeOutfit__picture" onClick={show} aria-label="Open picture">
          {children}
        </button>
      ) : (
        <Button variant="secondary" size="small" onClick={show}>
          {hasPicture ? 'Open picture' : 'Visualize'}
        </Button>
      )}
      {isShown && (
        <DialogWindow title="Visualize" label="Picture of your outfit" onRequestClose={() => setIsShown(false)}>
          <div className="VisualizeOutfit" aria-live="polite">
            {isLoading && <p className="VisualizeOutfit__wait">Getting your picture. A new one can take up to half a minute.</p>}
            {error && <Message tone="error" inline className="VisualizeOutfit__error">{error.message}</Message>}
            {picture && (
              <>
                {/* Without Supabase, the picture is a path on the API's own server */}
                <img src={new URL(picture.imageUrl, apiUrl).href} alt="The outfit, drawn by AI" />
                <p>{describeSources(picture.drawnFromPhotos)}</p>
              </>
            )}
            {picture?.isOutdated && <p>Your items, your profile or your photos of yourself have changed since this picture was drawn.</p>}
          </div>
          {picture?.isOutdated && (
            <div className="DialogWindow__actions">
              <Button onClick={redraw}>Update picture</Button>
            </div>
          )}
        </DialogWindow>
      )}
    </>
  );
};

export default VisualizeOutfit;
