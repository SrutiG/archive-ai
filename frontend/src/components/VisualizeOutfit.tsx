import React, { useRef } from 'react';
import './VisualizeOutfit.css';
import { Button, Heading, Message } from '../design-system';
import { useOutfitPicture } from '../hooks/useOutfitPicture';

interface VisualizeOutfitProps {
  itemIds: string[];
  apiUrl: string;
}

/** A button that shows the outfit on a mannequin. Nothing is paid for until it is pressed. */
const VisualizeOutfit: React.FC<VisualizeOutfitProps> = ({ itemIds, apiUrl }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { picture, error, isLoading, open, redraw } = useOutfitPicture(itemIds);

  const show = () => {
    dialogRef.current?.showModal();
    open();
  };

  return (
    <>
      <Button variant="secondary" size="small" onClick={show}>
        Visualize
      </Button>
      <dialog ref={dialogRef} className="VisualizeOutfit" aria-label="Your outfit on a mannequin">
        <Heading level={2}>Visualize</Heading>
        <div aria-live="polite">
          {isLoading && <p className="VisualizeOutfit__wait">Getting your picture. A new one takes about 10 seconds.</p>}
          {error && <Message tone="error" inline className="VisualizeOutfit__error">{error.message}</Message>}
          {picture && (
            <>
              {/* Without Supabase, the picture is a path on the API's own server */}
              <img src={new URL(picture.imageUrl, apiUrl).href} alt="The outfit on a mannequin" />
              <p>Drawn by AI from your items' details, so pieces can look a little different from the real ones.</p>
            </>
          )}
          {picture?.isOutdated && <p>You changed an item after this picture was made.</p>}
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
