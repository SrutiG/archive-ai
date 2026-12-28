import React, { useRef } from 'react';
import './VisualizeOutfit.css';
import { Button, Heading, Message } from '../design-system';
import { useOutfitPicture } from '../hooks/useOutfitPicture';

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

/** A button that shows the outfit on a mannequin. Nothing is paid for until it is pressed. */
const VisualizeOutfit: React.FC<VisualizeOutfitProps> = ({ itemIds, apiUrl, hasPicture = false, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { picture, error, isLoading, open, redraw } = useOutfitPicture(itemIds);

  const show = () => {
    dialogRef.current?.showModal();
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
      <dialog ref={dialogRef} className="VisualizeOutfit" aria-label="Your outfit on a mannequin">
        <Heading level={2}>Visualize</Heading>
        <div aria-live="polite">
          {isLoading && <p className="VisualizeOutfit__wait">Getting your picture. A new one takes about 10 seconds.</p>}
          {error && <Message tone="error" inline className="VisualizeOutfit__error">{error.message}</Message>}
          {picture && (
            <>
              {/* Without Supabase, the picture is a path on the API's own server */}
              <img src={new URL(picture.imageUrl, apiUrl).href} alt="The outfit on a mannequin" />
              <p>{describeSources(picture.drawnFromPhotos)}</p>
            </>
          )}
          {picture?.isOutdated && <p>Your items or your body details have changed since this picture was drawn.</p>}
        </div>
        <footer>
          {picture?.isOutdated && <Button size="small" onClick={redraw}>Update picture</Button>}
          <Button variant="secondary" size="small" onClick={() => dialogRef.current?.close()}>
            Close
          </Button>
        </footer>
      </dialog>
    </>
  );
};

export default VisualizeOutfit;
