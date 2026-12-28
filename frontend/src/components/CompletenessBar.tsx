import React from 'react';
import type { WardrobeItem } from '../App';
import { checkMissingFields } from '../utils/checkMissingFields';

const CompletenessBar: React.FC<{ items: WardrobeItem[] }> = ({ items }) => {
  const completeCount = items.length - checkMissingFields(items).length;
  return (
    <div className="CompletenessBar">
      <strong>{completeCount} of {items.length} pieces complete</strong>
      <progress value={completeCount} max={items.length} aria-label="Pieces complete" />
    </div>
  );
};

export default CompletenessBar;
