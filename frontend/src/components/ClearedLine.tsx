import React, { useEffect, useRef } from 'react';
import './PlanLine.css';
import { Button } from '../design-system';

interface ClearedLineProps {
  hadOutfits: boolean;
  onUndo: () => void;
}

/** Says what was cleared. It takes the focus, which also brings it into view, because the button that was pressed is gone. */
const ClearedLine: React.FC<ClearedLineProps> = ({ hadOutfits, onUndo }) => {
  const line = useRef<HTMLParagraphElement>(null);

  useEffect(() => line.current?.focus(), []);

  return (
    <div className="PlanLine">
      <p ref={line} tabIndex={-1}>{hadOutfits ? 'Form and outfits cleared.' : 'Form cleared.'}</p>
      <Button variant="link" onClick={onUndo} aria-label="Undo clearing">Undo</Button>
    </div>
  );
};

export default ClearedLine;
